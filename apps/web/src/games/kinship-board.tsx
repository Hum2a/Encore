import {
  ANIMALS,
  LIBRARY_MANIFEST,
  createLibraryClient,
  getAnimal,
  getGuessedAnimal,
  getTaxon,
  nextHint,
  normalizeAnimalName,
  revealedLineage,
  resolveAnimalName,
  type KinshipMove,
  type KinshipPlayState,
  type KinshipPuzzle,
  type LibrarySearchResult,
} from '@encore/game-kinship';
import { usePointerInput } from '@encore/ui-kit';
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  RANK_LETTER,
  animalClass,
  coachMessage,
  commitLocalPar,
  displayedPar,
  formatParLine,
  kinshipPlayContext,
  ladderLine,
  markCoachSeen,
  practiceClasses,
  readCoachSeen,
  readLocalPar,
  readRecentGroups,
  readRecentGuesses,
  recentGroupNote,
  recordRecentGroup,
  rememberGuess,
  sameRankCopy,
  shareLadder,
  shortestMissedBranch,
  suggestByCommonName,
  targetGroup,
  utcDay,
  wrongBranchId,
  type RecentGuess,
} from './kinship-day.js';
import {
  formatSpeciesLabel,
  readKinshipNameStyle,
  subscribeKinshipNameStyle,
  type KinshipNameStyle,
} from './kinship-name-pref.js';
import {
  buildKinshipTree,
  cameraForFrame,
  collapseDistantClades,
  focusFrame,
  focusKeepIds,
  layoutKinshipTree,
  type KinshipTreeNode,
} from './kinship-tree-layout.js';
import { KinshipTree, type KinshipTreeHandle } from './kinship-library-tree.js';
import { getLocalFallbackSummary } from './kinship-wiki.js';
import './kinship-board.css';

interface KinshipBoardProps {
  puzzle: KinshipPuzzle;
  playState: KinshipPlayState;
  onMove: (move: KinshipMove) => boolean | void;
  solved: boolean;
  assistive?: boolean;
  revealSolution?: boolean;
  mode?: 'daily' | 'practice' | 'archive';
  date?: string | null;
}

const library = createLibraryClient();
const curatedIds = new Set(ANIMALS.map((animal) => animal.id));

function RankMark({ rank }: { rank: string }) {
  const letter = RANK_LETTER[rank];
  if (!letter) return null;
  return (
    <span className={`kinship-rank-letter kinship-rank-letter--${rank}`} aria-hidden="true">
      {letter}
    </span>
  );
}

function speciesPrimary(
  common: string,
  scientific: string,
  style: KinshipNameStyle,
): { primary: string; secondary: string | null } {
  return formatSpeciesLabel(common, scientific, style);
}

function nodeTitle(node: KinshipTreeNode, style: KinshipNameStyle): string {
  if (node.isMystery) return 'Mystery animal';
  if (node.rank !== 'species') return node.name;
  const common = node.commonName || node.name;
  return speciesPrimary(common, node.scientificName || common, style).primary;
}

const KinshipFocusTree = forwardRef<
  KinshipTreeHandle,
  {
    state: KinshipPlayState;
    shakeId: string | null;
    nameStyle: KinshipNameStyle;
    onInspect: (id: string) => void;
  }
>(function KinshipFocusTree({ state, shakeId, nameStyle, onInspect }, ref) {
  const viewport = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const camera = useRef({ x: 0, y: 0, scale: 1 });
  const press = useRef<{
    x: number;
    y: number;
    cameraX: number;
    cameraY: number;
    id: number;
  } | null>(null);
  const model = useMemo(() => {
    const root = buildKinshipTree(state);
    if (!root) return null;
    const anchor = state.guesses.at(-1)?.sharedTaxonId ?? root.id;
    const keep = focusKeepIds(root, anchor);
    const collapsed = collapseDistantClades(root, keep);
    return { layout: layoutKinshipTree(collapsed, 'vertical'), keep };
  }, [state]);
  const paint = useCallback(() => {
    if (!world.current) return;
    const { x, y, scale } = camera.current;
    world.current.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  }, []);
  const applyFrame = useCallback(
    (keepOnly: boolean) => {
      const view = viewport.current;
      if (!view || !model) return;
      const width = view.clientWidth;
      const height = view.clientHeight;
      if (width < 20 || height < 20) return;
      const frame = keepOnly
        ? focusFrame(model.layout.nodes, model.keep)
        : focusFrame(model.layout.nodes, new Set(model.layout.nodes.map((node) => node.id)));
      if (!frame) return;
      camera.current = cameraForFrame({ width, height }, frame, keepOnly ? 1.35 : 1);
      paint();
    },
    [model, paint],
  );
  const zoom = useCallback(
    (direction: number) => {
      const view = viewport.current;
      if (!view) return;
      const previous = camera.current;
      const scale = Math.max(0.2, Math.min(2, previous.scale * (direction > 0 ? 1.25 : 0.8)));
      const cx = view.clientWidth / 2;
      const cy = view.clientHeight / 2;
      camera.current = {
        scale,
        x: cx - ((cx - previous.x) * scale) / previous.scale,
        y: cy - ((cy - previous.y) * scale) / previous.scale,
      };
      paint();
    },
    [paint],
  );
  useImperativeHandle(
    ref,
    () => ({
      zoom,
      fit: () => applyFrame(false),
    }),
    [zoom, applyFrame],
  );
  useLayoutEffect(() => {
    applyFrame(state.guesses.length > 0);
  }, [applyFrame, state.guesses.length]);
  useLayoutEffect(() => {
    const view = viewport.current;
    if (!view) return;
    const observer = new ResizeObserver(() => applyFrame(state.guesses.length > 0));
    observer.observe(view);
    return () => observer.disconnect();
  }, [applyFrame, state.guesses.length]);
  if (!model)
    return <p className="kinship-tree__help">The tree will appear with the first clue.</p>;
  return (
    <div className="kinship-tree" role="region" aria-label="Revealed classification tree">
      <div
        ref={viewport}
        className="kinship-tree__viewport encore-focus-ring"
        tabIndex={0}
        role="group"
        aria-label="Tree canvas. Drag to move. The view rests on the shared branch."
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          if ((event.target as Element).closest('button')) return;
          event.stopPropagation();
          event.currentTarget.setPointerCapture(event.pointerId);
          press.current = {
            x: event.clientX,
            y: event.clientY,
            cameraX: camera.current.x,
            cameraY: camera.current.y,
            id: event.pointerId,
          };
          event.currentTarget.classList.add('kinship-tree__viewport--panning');
        }}
        onPointerMove={(event) => {
          if (!press.current || press.current.id !== event.pointerId) return;
          camera.current.x = press.current.cameraX + event.clientX - press.current.x;
          camera.current.y = press.current.cameraY + event.clientY - press.current.y;
          paint();
        }}
        onPointerUp={(event) => {
          if (!press.current || press.current.id !== event.pointerId) return;
          press.current = null;
          event.currentTarget.classList.remove('kinship-tree__viewport--panning');
        }}
      >
        <div
          ref={world}
          className="kinship-tree__world"
          style={{ width: model.layout.width, height: model.layout.height }}
        >
          <svg
            width={model.layout.width}
            height={model.layout.height}
            aria-hidden="true"
            className="kinship-tree__branches"
          >
            {model.layout.connectors.map((edge) => (
              <path
                key={edge.id}
                d={edge.path}
                className={`kinship-tree__edge kinship-tree__edge--${edge.type}`}
              />
            ))}
          </svg>
          {model.layout.nodes.map((node) => {
            const interactive = node.guessed && !node.isMystery;
            const body = (
              <>
                <small>
                  {!node.isMystery && <RankMark rank={node.rank} />}
                  {node.isMystery
                    ? 'Find this species'
                    : node.collapsed
                      ? 'Collapsed'
                      : node.guessed
                        ? `Guess ${node.guessIndex ?? ''}`
                        : `${node.rank}${node.shared ? ' / shared' : ''}`}
                </small>
                <strong>{nodeTitle(node, nameStyle)}</strong>
                {node.isMystery && <span>Mystery animal</span>}
                {node.collapsed && node.collapsedCount ? (
                  <span>{node.collapsedCount} hidden</span>
                ) : null}
              </>
            );
            const className = `kinship-tree__node kinship-tree__node--${node.rank}${node.shared ? ' kinship-tree__node--shared' : ''}${node.isMystery ? ' kinship-tree__node--mystery' : ''}${node.collapsed ? ' kinship-tree__node--collapsed' : ''}${node.id === shakeId ? ' kinship-tree__node--shake' : ''}`;
            const style = {
              left: node.x,
              top: node.y,
              width: node.width,
              height: node.height,
            };
            if (interactive) {
              return (
                <button
                  key={node.id}
                  type="button"
                  data-tree-node={node.id}
                  className={`${className} encore-focus-ring`}
                  style={style}
                  onClick={() => onInspect(node.id)}
                >
                  {body}
                </button>
              );
            }
            return (
              <div key={node.id} data-tree-node={node.id} className={className} style={style}>
                {body}
              </div>
            );
          })}
        </div>
      </div>
      <p className="kinship-tree__help">Drag to explore. Each guess frames the shared branch.</p>
    </div>
  );
});

export function KinshipBoard({
  puzzle,
  playState,
  onMove,
  assistive,
  revealSolution,
  mode,
  date,
}: KinshipBoardProps) {
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const tree = useRef<KinshipTreeHandle>(null);
  const round = useRef(puzzle);
  round.current = puzzle;
  const currentState = useRef(playState);
  currentState.current = playState;
  const seenGuesses = useRef(playState.guesses.length);
  const id = useId();
  const nameStyle = useSyncExternalStore(
    subscribeKinshipNameStyle,
    readKinshipNameStyle,
    () => 'common' as const,
  );
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<LibrarySearchResult | null>(null);
  const [active, setActive] = useState(-1);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [retry, setRetry] = useState(0);
  const [remote, setRemote] = useState<{
    query: string;
    results: LibrarySearchResult[];
    status: 'loading' | 'ready' | 'error';
  }>({ query: '', results: [], status: 'ready' });
  const [view, setView] = useState<'tree' | 'table'>('tree');
  const [pane, setPane] = useState<'list' | 'tree'>('list');
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  const [wikiId, setWikiId] = useState<string | null>(null);
  const [classId, setClassId] = useState<string | null>(null);
  const [recent, setRecent] = useState<RecentGuess[]>(() => readRecentGuesses());
  const [coachSeen, setCoachSeen] = useState(() => readCoachSeen());
  const [spoil, setSpoil] = useState(false);
  const [shakeId, setShakeId] = useState<string | null>(null);
  const [contrast, setContrast] = useState(false);
  const classes = useMemo(() => practiceClasses(), []);
  const context = useMemo(() => {
    if (mode) return { mode, date: date ?? null };
    if (typeof window === 'undefined') return { mode: 'daily' as const, date: null };
    return kinshipPlayContext(window.location.pathname, window.location.search);
  }, [mode, date]);
  const today = context.date ?? utcDay(new Date());
  const group = targetGroup(puzzle.targetId);
  const softness =
    context.mode === 'practice' || !group
      ? null
      : recentGroupNote(group.id, today, readRecentGroups());
  const guessedIds = useMemo(
    () => new Set(playState.guesses.map((guess) => guess.animalId)),
    [playState.guesses],
  );
  const suggestions = useMemo(() => {
    if (selected) return [];
    const local = suggestByCommonName(query, 24).map((animal) => ({
      id: animal.id,
      name: animal.name,
      scientificName: animal.scientificName,
    }));
    const results = [...local, ...(remote.query === query ? remote.results : [])];
    return results
      .filter((animal, index) => results.findIndex((item) => item.id === animal.id) === index)
      .filter((animal) => !guessedIds.has(animal.id))
      .filter((animal) => !classId || animalClass(animal.id)?.id === classId)
      .slice(0, 8);
  }, [query, selected, remote, guessedIds, classId]);
  const resolvedAnimal = selected ?? resolveAnimalName(query);
  const isAlreadyGuessed = Boolean(resolvedAnimal && guessedIds.has(resolvedAnimal.id));
  const guessedIndex = resolvedAnimal
    ? playState.guesses.findIndex((guess) => guess.animalId === resolvedAnimal.id)
    : -1;
  useEffect(() => {
    const media = window.matchMedia('(prefers-contrast: more)');
    const sync = () => setContrast(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  useEffect(() => {
    if (playState.guesses.length <= seenGuesses.current) {
      seenGuesses.current = playState.guesses.length;
      return;
    }
    seenGuesses.current = playState.guesses.length;
    const branch = wrongBranchId(playState.guesses);
    if (!branch) return;
    setShakeId(branch);
    const timer = window.setTimeout(() => setShakeId(null), 480);
    return () => window.clearTimeout(timer);
  }, [playState.guesses]);
  useEffect(() => {
    if (!shakeId || !root.current) return;
    const node = root.current.querySelector<HTMLElement>(`[data-tree-node="${shakeId}"]`);
    node?.classList.add('kinship-tree__node--shake');
    return () => node?.classList.remove('kinship-tree__node--shake');
  }, [shakeId, view]);
  useEffect(() => {
    if (context.mode === 'practice' || !group) return;
    recordRecentGroup({ date: today, groupId: group.id, groupName: group.label });
  }, [context.mode, group, today]);
  useEffect(() => {
    if (playState.status !== 'won') return;
    commitLocalPar(
      puzzle.difficulty,
      playState.guesses.length,
      `${puzzle.targetId}:${playState.guesses.length}`,
    );
  }, [playState.status, playState.guesses.length, puzzle.difficulty, puzzle.targetId]);
  useEffect(() => {
    if (selected || normalizeAnimalName(query).length < 2) return;
    let cancelled = false;
    const timeout = setTimeout(() => {
      setRemote({ query, results: [], status: 'loading' });
      void library
        .search(query)
        .then((results) => {
          if (!cancelled) setRemote({ query, results, status: 'ready' });
        })
        .catch(() => {
          if (!cancelled) setRemote({ query, results: [], status: 'error' });
        });
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [query, selected, retry]);
  const playing = playState.status === 'playing';
  const known = revealedLineage(playState);
  const best = getTaxon(known.at(-1)!);
  const latest = playState.guesses.at(-1);
  const latestAnimal = latest ? getGuessedAnimal(playState, latest.animalId) : null;
  const latestLabel = latestAnimal
    ? speciesPrimary(latestAnimal.name, latestAnimal.scientificName, nameStyle).primary
    : '';
  const resultMessage = latest
    ? latest.correct
      ? `${latestLabel}: found the mystery animal.`
      : `${latestLabel}: ${sameRankCopy(getTaxon(latest.sharedTaxonId).rank, false)} (${getTaxon(latest.sharedTaxonId).name}).`
    : 'Start anywhere. Every species has a place on the tree.';
  const showCoach = !coachSeen && playState.guesses.length > 0 && latest;
  const missed = playState.gaveUp ? shortestMissedBranch(playState) : null;
  const ladder = shareLadder(playState);
  const par = displayedPar(
    puzzle.difficulty,
    playState.guesses.length,
    playState.status,
    `${puzzle.targetId}:${playState.guesses.length}`,
  );
  const wikiAnimal = wikiId ? getGuessedAnimal(playState, wikiId) : null;
  const wiki = wikiAnimal
    ? getLocalFallbackSummary(wikiAnimal.id, 'species', wikiAnimal.name, wikiAnimal.scientificName)
    : null;
  const answerAnimal = getAnimal(puzzle.targetId);
  const answerLabel = speciesPrimary(answerAnimal.name, answerAnimal.scientificName, nameStyle);
  function labelFor(animal: { name: string; scientificName: string }) {
    return speciesPrimary(animal.name, animal.scientificName, nameStyle);
  }
  function choose(animal: LibrarySearchResult) {
    setSelected(animal);
    setQuery(nameStyle === 'scientific' ? animal.scientificName : animal.name);
    setActive(-1);
    setMessage('');
    input.current?.focus();
  }
  async function submit() {
    if (!playing || submitting) return;
    const text = normalizeAnimalName(query);
    const exact = suggestions.filter(
      (animal) =>
        normalizeAnimalName(animal.name) === text ||
        normalizeAnimalName(animal.scientificName) === text,
    );
    const animal = selected ?? resolveAnimalName(query) ?? (exact.length === 1 ? exact[0] : null);
    if (!animal) {
      setMessage(
        'Choose a species from the suggestions. Some names refer to more than one animal.',
      );
      return;
    }
    if (playState.guesses.some((guess) => guess.animalId === animal.id)) {
      setMessage('You have already guessed this animal. Try another species.');
      return;
    }
    setSubmitting(true);
    try {
      const witness = curatedIds.has(animal.id) ? undefined : await library.witness(animal.id);
      if (round.current !== puzzle || currentState.current !== playState) return;
      if (
        onMove({ type: 'guess', animalId: animal.id, ...(witness ? { witness } : {}) }) === false
      ) {
        setMessage('That guess was not accepted.');
        return;
      }
      setRecent(
        rememberGuess({
          id: animal.id,
          name: animal.name,
          scientificName: animal.scientificName,
        }),
      );
      if (window.matchMedia('(max-width: 850px)').matches) setPane('tree');
      setQuery('');
      setSelected(null);
      setActive(-1);
      setMessage('');
      input.current?.focus();
    } catch {
      setMessage('Could not load this species. Check your connection and try Guess again.');
    } finally {
      setSubmitting(false);
    }
  }
  function action(value: string) {
    if (value.startsWith('select:')) {
      const animal = suggestions.find((item) => item.id === value.slice(7));
      if (animal) choose(animal);
      return;
    }
    if (value.startsWith('recent:')) {
      const animal = recent.find((item) => item.id === value.slice(7));
      if (animal) choose(animal);
      return;
    }
    if (value === 'class:all') {
      setClassId(null);
      return;
    }
    if (value.startsWith('class:')) {
      setClassId(value.slice(6));
      return;
    }
    if (value.startsWith('wiki:')) {
      setWikiId(value.slice(5));
      return;
    }
    if (value === 'wiki-close') {
      setWikiId(null);
      return;
    }
    if (value === 'coach-dismiss') {
      markCoachSeen();
      setCoachSeen(true);
      return;
    }
    if (value === 'spoil-toggle') {
      setSpoil((open) => !open);
      return;
    }
    if (value === 'pane-list' || value === 'pane-tree') {
      setPane(value === 'pane-list' ? 'list' : 'tree');
      return;
    }
    if (value === 'guess') void submit();
    if (value === 'tree' || value === 'table') setView(value);
    if (value === 'retry') setRetry((count) => count + 1);
    if (value === 'zoom-in') tree.current?.zoom(1);
    if (value === 'zoom-out') tree.current?.zoom(-1);
    if (value === 'fit-tree') tree.current?.fit();
    if (value === 'give-up') setConfirmGiveUp(true);
    if (value === 'cancel') setConfirmGiveUp(false);
    if (value === 'confirm') {
      onMove({ type: 'give-up' });
      setConfirmGiveUp(false);
    }
  }
  const { pointerHandlers } = usePointerInput({
    getCellRects: () => {
      if (!root.current) return [];
      const bounds = root.current.getBoundingClientRect();
      return Array.from(
        root.current.querySelectorAll<HTMLButtonElement>('[data-kinship-action]'),
      ).map((button, row) => {
        const rect = button.getBoundingClientRect();
        return {
          row,
          col: 0,
          x: rect.left - bounds.left,
          y: rect.top - bounds.top,
          width: rect.width,
          height: rect.height,
          size: Math.min(rect.width, rect.height),
        };
      });
    },
    snapTolerance: 0,
    onCellRelease: (cell, path, event) => {
      if (event.type === 'pointercancel' || path[0]?.row !== cell.row) return;
      const button =
        root.current?.querySelectorAll<HTMLButtonElement>('[data-kinship-action]')[cell.row];
      if (button && !button.disabled) action(button.dataset.kinshipAction!);
    },
  });
  const buttonProps = (value: string) => ({
    'data-kinship-action': value,
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      if (event.detail === 0) action(value);
    },
  });
  return (
    <div
      ref={root}
      {...pointerHandlers}
      className={`kinship-board kinship-board--pane-${pane}${assistive ? ' kinship-board--assistive' : ''}${assistive || contrast ? ' kinship-board--contrast' : ''}`}
    >
      <header className="kinship-intro">
        <div>
          <p className="kinship-eyebrow">One animal. A world of connections.</p>
          <h2>
            {playing
              ? 'Follow the family tree.'
              : playState.status === 'won'
                ? 'A family resemblance.'
                : 'Meet the mystery animal.'}
          </h2>
          <p>Find the hidden species in {puzzle.maxGuesses} guesses.</p>
          <p className="kinship-par">Par {readLocalPar(puzzle.difficulty)}</p>
          {softness && (
            <p className="kinship-softness" role="status">
              {softness}
            </p>
          )}
        </div>
        <div className="kinship-budget">
          <strong>{puzzle.maxGuesses - playState.guesses.length}</strong>
          <span>guesses left</span>
        </div>
      </header>
      <div className="kinship-pane-tabs" role="tablist" aria-label="Board panes">
        <button
          type="button"
          className="kinship-button encore-focus-ring"
          aria-pressed={pane === 'list'}
          {...buttonProps('pane-list')}
        >
          List
        </button>
        <button
          type="button"
          className="kinship-button encore-focus-ring"
          aria-pressed={pane === 'tree'}
          {...buttonProps('pane-tree')}
        >
          Tree
        </button>
      </div>
      <div className="kinship-grid">
        <aside className="kinship-controls" aria-label="Guesses and clues">
          {playing ? (
            <div className="kinship-search" aria-busy={submitting}>
              {recent.length > 0 && (
                <ul className="kinship-recent" aria-label="Recent guesses">
                  {recent.map((animal) => {
                    const text = labelFor(animal);
                    return (
                      <li key={animal.id}>
                        <button
                          type="button"
                          className="kinship-recent__chip encore-focus-ring"
                          {...buttonProps(`recent:${animal.id}`)}
                        >
                          {text.primary}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <label htmlFor={`${id}-search`}>Animal name</label>
              {context.mode === 'practice' && (
                <div className="kinship-class-filter" role="group" aria-label="Filter by class">
                  <button
                    type="button"
                    className="kinship-button encore-focus-ring"
                    aria-pressed={classId === null}
                    {...buttonProps('class:all')}
                  >
                    All
                  </button>
                  {classes.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      className="kinship-button encore-focus-ring"
                      aria-pressed={classId === entry.id}
                      {...buttonProps(`class:${entry.id}`)}
                    >
                      {entry.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="kinship-search-row">
                <input
                  ref={input}
                  id={`${id}-search`}
                  className="encore-focus-ring"
                  type="text"
                  value={query}
                  autoComplete="off"
                  maxLength={100}
                  placeholder="Common or scientific name"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={suggestions.length > 0}
                  aria-controls={`${id}-suggestions`}
                  aria-describedby={`${id}-search-help`}
                  {...(active >= 0 && suggestions[active]
                    ? { 'aria-activedescendant': `${id}-option-${active}` }
                    : {})}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setSelected(null);
                    setActive(-1);
                    setMessage('');
                  }}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return;
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                      event.preventDefault();
                      if (suggestions.length)
                        setActive((previous) =>
                          previous < 0
                            ? event.key === 'ArrowDown'
                              ? 0
                              : suggestions.length - 1
                            : (previous +
                                (event.key === 'ArrowDown' ? 1 : -1) +
                                suggestions.length) %
                              suggestions.length,
                        );
                    } else if (event.key === 'Enter') {
                      event.preventDefault();
                      if (active >= 0 && suggestions[active]) choose(suggestions[active]!);
                      else if (!isAlreadyGuessed) void submit();
                      else {
                        setMessage(
                          `You have already guessed ${resolvedAnimal?.name} (Guess #${guessedIndex + 1}). Try another species.`,
                        );
                      }
                    } else if (event.key === 'Escape') {
                      setQuery('');
                      setSelected(null);
                      setActive(-1);
                    }
                  }}
                />
                <button
                  type="button"
                  className="kinship-button kinship-button--primary encore-focus-ring"
                  disabled={!query.trim() || submitting || isAlreadyGuessed}
                  title={isAlreadyGuessed ? 'This animal has already been guessed' : undefined}
                  {...buttonProps('guess')}
                >
                  {submitting ? 'Loading' : 'Guess'}
                </button>
              </div>
              <p id={`${id}-search-help`} className="kinship-search-help">
                {LIBRARY_MANIFEST.speciesCount.toLocaleString('en-GB')} species. Use arrow keys to
                choose, then Enter.
              </p>
              <ul
                id={`${id}-suggestions`}
                role="listbox"
                aria-label="Animal suggestions"
                className="kinship-suggestions"
                hidden={!suggestions.length}
              >
                {suggestions.map((animal, index) => {
                  const text = labelFor(animal);
                  return (
                    <li key={animal.id} role="presentation">
                      <button
                        type="button"
                        role="option"
                        aria-selected={active === index}
                        id={`${id}-option-${index}`}
                        className="encore-focus-ring"
                        {...buttonProps(`select:${animal.id}`)}
                      >
                        <strong>{text.primary}</strong>
                        {text.secondary && <i>{text.secondary}</i>}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {(message || isAlreadyGuessed) && (
                <p className="kinship-message" role="alert">
                  {message ||
                    `You have already guessed ${resolvedAnimal?.name} (Guess #${guessedIndex + 1}). Try another species.`}
                </p>
              )}
              {remote.query === query && !selected && remote.status === 'loading' && (
                <p className="kinship-search-status" role="status">
                  Searching the species library...
                </p>
              )}
              {remote.query === query && !selected && remote.status === 'error' && (
                <div className="kinship-search-status" role="status">
                  The wider library is unavailable. Familiar animals still work.{' '}
                  <button
                    type="button"
                    className="kinship-button encore-focus-ring"
                    {...buttonProps('retry')}
                  >
                    Retry search
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="kinship-answer" role="status">
              <p className="kinship-eyebrow">The mystery species</p>
              <h3>{answerLabel.primary}</h3>
              {answerLabel.secondary && (
                <p>
                  <i>{answerLabel.secondary}</i>
                </p>
              )}
              <p>
                {playState.status === 'won'
                  ? `Found in ${playState.guesses.length} guesses.`
                  : playState.gaveUp
                    ? 'You revealed the answer.'
                    : 'All guesses used.'}{' '}
                Hints used: {playState.hints.length}.
              </p>
              <p className="kinship-par-line">
                {formatParLine(playState.guesses.length, par, puzzle.difficulty)}
              </p>
              {missed && (
                <p>
                  Shortest missed branch: {missed.name} ({missed.rank}).
                </p>
              )}
              {ladder.length > 0 && (
                <div className="kinship-ladder">
                  <p className="kinship-eyebrow">Rank ladder</p>
                  <ol>
                    {ladder.map((row) => (
                      <li key={row.index}>{ladderLine(row, spoil, nameStyle)}</li>
                    ))}
                  </ol>
                  <button
                    type="button"
                    className="kinship-button encore-focus-ring"
                    aria-pressed={spoil}
                    {...buttonProps('spoil-toggle')}
                  >
                    {spoil ? 'Hide species names' : 'Show species names'}
                  </button>
                </div>
              )}
              <a
                className="encore-focus-ring"
                href={`https://www.gbif.org/species/${puzzle.targetId}`}
                target="_blank"
                rel="noreferrer"
              >
                Explore this species on GBIF
              </a>
            </div>
          )}
          <p className="kinship-feedback" role="status" aria-live="polite">
            {message || resultMessage}
          </p>
          {showCoach && latest && (
            <div className="kinship-coach" role="status">
              <p>
                {coachMessage(
                  latest.correct ? 'species' : getTaxon(latest.sharedTaxonId).rank,
                  latest.correct ? latestLabel : getTaxon(latest.sharedTaxonId).name,
                )}
              </p>
              <button
                type="button"
                className="kinship-button encore-focus-ring"
                {...buttonProps('coach-dismiss')}
              >
                Got it
              </button>
            </div>
          )}
          <div className="kinship-clue" role="status" aria-live="polite">
            <span>Closest revealed group</span>
            <strong>
              <RankMark rank={best.rank} />
              {best.name}
            </strong>
            <small>
              {sameRankCopy(best.rank, best.rank === 'species' && !playing)} /{' '}
              {puzzle.maxGuesses - playState.guesses.length} guesses left / {playState.hints.length}{' '}
              {playState.hints.length === 1 ? 'hint' : 'hints'}
            </small>
            <p>
              Follow the green branch. Each shared group brings you closer to the mystery species.
            </p>
          </div>
          {playState.guesses.length > 0 && (
            <div className="kinship-history-feed" aria-label="Previous guesses summary">
              <div className="kinship-history-feed__header">
                <span className="kinship-history-feed__title">Guesses Made</span>
                <span className="kinship-history-feed__badge">
                  {playState.guesses.length} / {puzzle.maxGuesses}
                </span>
              </div>
              <ul className="kinship-history-feed__list">
                {playState.guesses.map((guess, index) => {
                  const animal = getGuessedAnimal(playState, guess.animalId);
                  const taxon = getTaxon(guess.sharedTaxonId);
                  const text = labelFor(animal);
                  const phrase = sameRankCopy(taxon.rank, guess.correct);
                  return (
                    <li key={guess.animalId} className="kinship-history-feed__item">
                      <button
                        type="button"
                        className="kinship-history-feed__btn encore-focus-ring"
                        title={`Inspect details for ${text.primary}`}
                        {...buttonProps(`wiki:${animal.id}`)}
                        onClick={() => setWikiId(animal.id)}
                      >
                        <span className="kinship-history-feed__num">#{index + 1}</span>
                        <div className="kinship-history-feed__info">
                          <strong>{text.primary}</strong>
                          <small>{guess.correct ? phrase : `${phrase} (${taxon.name})`}</small>
                        </div>
                        <span
                          className={`kinship-history-feed__status ${guess.correct ? 'kinship-history-feed__status--won' : ''}`}
                          data-rank={guess.correct ? 'species' : taxon.rank}
                        >
                          <RankMark rank={guess.correct ? 'species' : taxon.rank} />
                          {phrase}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {wiki && wikiAnimal && (
            <section className="kinship-wiki kinship-detail-sheet" aria-label="Species notes">
              <h3>{labelFor(wikiAnimal).primary}</h3>
              {labelFor(wikiAnimal).secondary && (
                <p>
                  <i>{labelFor(wikiAnimal).secondary}</i>
                </p>
              )}
              <p>{wiki.extract}</p>
              <button
                type="button"
                className="kinship-button encore-focus-ring"
                {...buttonProps('wiki-close')}
              >
                Close notes
              </button>
            </section>
          )}
          <div className="kinship-trail" aria-label="Known classification">
            {known.map((key) => {
              const taxon = getTaxon(key);
              return (
                <span key={key}>
                  <RankMark rank={taxon.rank} />
                  {taxon.name}
                </span>
              );
            })}
          </div>
          {playing && (
            <div className="kinship-give-up">
              {confirmGiveUp ? (
                <>
                  <p>Reveal the animal and end this round?</p>
                  <button
                    type="button"
                    className="kinship-button encore-focus-ring"
                    {...buttonProps('confirm')}
                  >
                    Reveal and finish
                  </button>
                  <button
                    type="button"
                    className="kinship-button encore-focus-ring"
                    {...buttonProps('cancel')}
                  >
                    Keep playing
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="kinship-button encore-focus-ring"
                  {...buttonProps('give-up')}
                >
                  Give up
                </button>
              )}
              {!nextHint(playState) && (
                <small>All classification hints revealed. Find the exact species.</small>
              )}
            </div>
          )}
        </aside>
        <section className="kinship-diagram" aria-label="Animal relationships">
          <div className="kinship-view-controls" role="group" aria-label="Feedback view">
            <button
              type="button"
              aria-pressed={view === 'tree'}
              className="kinship-button encore-focus-ring"
              {...buttonProps('tree')}
            >
              Tree
            </button>
            <button
              type="button"
              aria-pressed={view === 'table'}
              className="kinship-button encore-focus-ring"
              {...buttonProps('table')}
            >
              Table
            </button>
            <button
              type="button"
              className="kinship-button encore-focus-ring"
              {...buttonProps('zoom-out')}
            >
              -
            </button>
            <button
              type="button"
              className="kinship-button encore-focus-ring"
              {...buttonProps('zoom-in')}
            >
              +
            </button>
            <button
              type="button"
              className="kinship-button encore-focus-ring"
              {...buttonProps('fit-tree')}
            >
              Fit
            </button>
            <span>
              {playState.guesses.length
                ? `${playState.guesses.length} species explored`
                : 'Your first branch starts here'}
            </span>
          </div>
          {view === 'tree' ? (
            playState.guesses.every((guess) => curatedIds.has(guess.animalId)) ? (
              <KinshipFocusTree
                ref={tree}
                state={playState}
                shakeId={shakeId}
                nameStyle={nameStyle}
                onInspect={setWikiId}
              />
            ) : (
              <KinshipTree ref={tree} state={playState} buttonProps={buttonProps} />
            )
          ) : (
            <div className="kinship-table-wrap">
              <table className="kinship-table">
                <caption>Guess history</caption>
                <thead>
                  <tr>
                    <th scope="col">Guess</th>
                    <th scope="col">Animal</th>
                    <th scope="col">Closest shared group</th>
                  </tr>
                </thead>
                <tbody>
                  {playState.guesses.map((guess, index) => {
                    const animal = getGuessedAnimal(playState, guess.animalId);
                    const taxon = getTaxon(guess.sharedTaxonId);
                    const text = labelFor(animal);
                    return (
                      <tr key={guess.animalId}>
                        <td>{index + 1}</td>
                        <th scope="row">
                          <button
                            type="button"
                            className="kinship-table-animal-btn encore-focus-ring"
                            title={`Inspect details for ${text.primary}`}
                            {...buttonProps(`wiki:${guess.animalId}`)}
                            onClick={() => setWikiId(guess.animalId)}
                          >
                            {text.primary}
                          </button>
                        </th>
                        <td>
                          <RankMark rank={taxon.rank} />
                          {taxon.name}
                          <small>
                            {sameRankCopy(taxon.rank, guess.correct)}
                            {guess.correct ? ' / found' : ''}
                          </small>
                        </td>
                      </tr>
                    );
                  })}
                  {!playState.guesses.length && (
                    <tr>
                      <td colSpan={3}>Your guesses will appear here.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
      {revealSolution && playing && <p>Developer answer: {answerLabel.primary}</p>}
      <p className="kinship-source">
        Classifications:{' '}
        <a
          className="encore-focus-ring"
          href={LIBRARY_MANIFEST.sourceUrl}
          target="_blank"
          rel="noreferrer"
        >
          {LIBRARY_MANIFEST.source}
        </a>{' '}
        ({LIBRARY_MANIFEST.license}). Library frozen {LIBRARY_MANIFEST.retrieved}. Species without
        common names use scientific names. Only available ranks are shown.
      </p>
    </div>
  );
}
