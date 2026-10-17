import {
  PLANTS,
  LIBRARY_MANIFEST,
  createLibraryClient,
  getPlant,
  getGuessedPlant,
  getTaxon,
  nextHint,
  normalizePlantName,
  revealedLineage,
  resolvePlantName,
  type GroveMove,
  type GrovePlayState,
  type GrovePuzzle,
  type LibrarySearchResult,
} from '@encore/game-grove';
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
  plantClass,
  coachMessage,
  commitLocalPar,
  displayedPar,
  formatParLine,
  grovePlayContext,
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
} from './grove-day.js';
import {
  formatSpeciesLabel,
  readGroveNameStyle,
  subscribeGroveNameStyle,
  type GroveNameStyle,
} from './grove-name-pref.js';
import {
  buildGroveTree,
  cameraForFrame,
  collapseDistantClades,
  focusFrame,
  focusKeepIds,
  layoutGroveTree,
  type GroveTreeNode,
} from './grove-tree-layout.js';
import { GroveTree, type GroveTreeHandle } from './grove-library-tree.js';
import { getLocalFallbackSummary } from './grove-wiki.js';
import './grove-board.css';

interface GroveBoardProps {
  puzzle: GrovePuzzle;
  playState: GrovePlayState;
  onMove: (move: GroveMove) => boolean | void;
  solved: boolean;
  assistive?: boolean;
  revealSolution?: boolean;
  mode?: 'daily' | 'practice' | 'archive';
  date?: string | null;
}

const library = createLibraryClient();
const curatedIds = new Set(PLANTS.map((plant) => plant.id));

function RankMark({ rank }: { rank: string }) {
  const letter = RANK_LETTER[rank];
  if (!letter) return null;
  return (
    <span className={`grove-rank-letter grove-rank-letter--${rank}`} aria-hidden="true">
      {letter}
    </span>
  );
}

function speciesPrimary(
  common: string,
  scientific: string,
  style: GroveNameStyle,
): { primary: string; secondary: string | null } {
  return formatSpeciesLabel(common, scientific, style);
}

function nodeTitle(node: GroveTreeNode, style: GroveNameStyle): string {
  if (node.isMystery) return 'Mystery plant';
  if (node.rank !== 'species') return node.name;
  const common = node.commonName || node.name;
  return speciesPrimary(common, node.scientificName || common, style).primary;
}

const GroveFocusTree = forwardRef<
  GroveTreeHandle,
  {
    state: GrovePlayState;
    shakeId: string | null;
    nameStyle: GroveNameStyle;
    onInspect: (id: string) => void;
  }
>(function GroveFocusTree({ state, shakeId, nameStyle, onInspect }, ref) {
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
    const root = buildGroveTree(state);
    if (!root) return null;
    const anchor = state.guesses.at(-1)?.sharedTaxonId ?? root.id;
    const keep = focusKeepIds(root, anchor);
    const collapsed = collapseDistantClades(root, keep);
    return { layout: layoutGroveTree(collapsed, 'vertical'), keep };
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
    return <p className="grove-tree__help">The tree will appear with the first clue.</p>;
  return (
    <div className="grove-tree" role="region" aria-label="Revealed classification tree">
      <div
        ref={viewport}
        className="grove-tree__viewport encore-focus-ring"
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
          event.currentTarget.classList.add('grove-tree__viewport--panning');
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
          event.currentTarget.classList.remove('grove-tree__viewport--panning');
        }}
      >
        <div
          ref={world}
          className="grove-tree__world"
          style={{ width: model.layout.width, height: model.layout.height }}
        >
          <svg
            width={model.layout.width}
            height={model.layout.height}
            aria-hidden="true"
            className="grove-tree__branches"
          >
            {model.layout.connectors.map((edge) => (
              <path
                key={edge.id}
                d={edge.path}
                className={`grove-tree__edge grove-tree__edge--${edge.type}`}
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
                {node.isMystery && <span>Mystery plant</span>}
                {node.collapsed && node.collapsedCount ? (
                  <span>{node.collapsedCount} hidden</span>
                ) : null}
              </>
            );
            const className = `grove-tree__node grove-tree__node--${node.rank}${node.shared ? ' grove-tree__node--shared' : ''}${node.isMystery ? ' grove-tree__node--mystery' : ''}${node.collapsed ? ' grove-tree__node--collapsed' : ''}${node.id === shakeId ? ' grove-tree__node--shake' : ''}`;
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
      <p className="grove-tree__help">Drag to explore. Each guess frames the shared branch.</p>
    </div>
  );
});

export function GroveBoard({
  puzzle,
  playState,
  onMove,
  assistive,
  revealSolution,
  mode,
  date,
}: GroveBoardProps) {
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const tree = useRef<GroveTreeHandle>(null);
  const round = useRef(puzzle);
  round.current = puzzle;
  const currentState = useRef(playState);
  currentState.current = playState;
  const seenGuesses = useRef(playState.guesses.length);
  const id = useId();
  const nameStyle = useSyncExternalStore(
    subscribeGroveNameStyle,
    readGroveNameStyle,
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
    return grovePlayContext(window.location.pathname, window.location.search);
  }, [mode, date]);
  const today = context.date ?? utcDay(new Date());
  const group = targetGroup(puzzle.targetId);
  const softness =
    context.mode === 'practice' || !group
      ? null
      : recentGroupNote(group.id, today, readRecentGroups());
  const guessedIds = useMemo(
    () => new Set(playState.guesses.map((guess) => guess.plantId)),
    [playState.guesses],
  );
  const suggestions = useMemo(() => {
    if (selected) return [];
    const local = suggestByCommonName(query, 24).map((plant) => ({
      id: plant.id,
      name: plant.name,
      scientificName: plant.scientificName,
    }));
    const results = [...local, ...(remote.query === query ? remote.results : [])];
    return results
      .filter((plant, index) => results.findIndex((item) => item.id === plant.id) === index)
      .filter((plant) => !guessedIds.has(plant.id))
      .filter((plant) => !classId || plantClass(plant.id)?.id === classId)
      .slice(0, 8);
  }, [query, selected, remote, guessedIds, classId]);
  const resolvedPlant = selected ?? resolvePlantName(query);
  const isAlreadyGuessed = Boolean(resolvedPlant && guessedIds.has(resolvedPlant.id));
  const guessedIndex = resolvedPlant
    ? playState.guesses.findIndex((guess) => guess.plantId === resolvedPlant.id)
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
    node?.classList.add('grove-tree__node--shake');
    return () => node?.classList.remove('grove-tree__node--shake');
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
    if (selected || normalizePlantName(query).length < 2) return;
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
  const latestPlant = latest ? getGuessedPlant(playState, latest.plantId) : null;
  const latestLabel = latestPlant
    ? speciesPrimary(latestPlant.name, latestPlant.scientificName, nameStyle).primary
    : '';
  const resultMessage = latest
    ? latest.correct
      ? `${latestLabel}: found the mystery plant.`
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
  const wikiPlant = wikiId ? getGuessedPlant(playState, wikiId) : null;
  const wiki = wikiPlant
    ? getLocalFallbackSummary(wikiPlant.id, 'species', wikiPlant.name, wikiPlant.scientificName)
    : null;
  const answerPlant = getPlant(puzzle.targetId);
  const answerLabel = speciesPrimary(answerPlant.name, answerPlant.scientificName, nameStyle);
  function labelFor(plant: { name: string; scientificName: string }) {
    return speciesPrimary(plant.name, plant.scientificName, nameStyle);
  }
  function choose(plant: LibrarySearchResult) {
    setSelected(plant);
    setQuery(nameStyle === 'scientific' ? plant.scientificName : plant.name);
    setActive(-1);
    setMessage('');
    input.current?.focus();
  }
  async function submit() {
    if (!playing || submitting) return;
    const text = normalizePlantName(query);
    const exact = suggestions.filter(
      (plant) =>
        normalizePlantName(plant.name) === text ||
        normalizePlantName(plant.scientificName) === text,
    );
    const plant = selected ?? resolvePlantName(query) ?? (exact.length === 1 ? exact[0] : null);
    if (!plant) {
      setMessage(
        'Choose a species from the suggestions. Some names refer to more than one plant.',
      );
      return;
    }
    if (playState.guesses.some((guess) => guess.plantId === plant.id)) {
      setMessage('You have already guessed this plant. Try another species.');
      return;
    }
    setSubmitting(true);
    try {
      const witness = curatedIds.has(plant.id) ? undefined : await library.witness(plant.id);
      if (round.current !== puzzle || currentState.current !== playState) return;
      if (
        onMove({ type: 'guess', plantId: plant.id, ...(witness ? { witness } : {}) }) === false
      ) {
        setMessage('That guess was not accepted.');
        return;
      }
      setRecent(
        rememberGuess({
          id: plant.id,
          name: plant.name,
          scientificName: plant.scientificName,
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
      const plant = suggestions.find((item) => item.id === value.slice(7));
      if (plant) choose(plant);
      return;
    }
    if (value.startsWith('recent:')) {
      const plant = recent.find((item) => item.id === value.slice(7));
      if (plant) choose(plant);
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
        root.current.querySelectorAll<HTMLButtonElement>('[data-grove-action]'),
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
        root.current?.querySelectorAll<HTMLButtonElement>('[data-grove-action]')[cell.row];
      if (button && !button.disabled) action(button.dataset.groveAction!);
    },
  });
  const buttonProps = (value: string) => ({
    'data-grove-action': value,
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      if (event.detail === 0) action(value);
    },
  });
  return (
    <div
      ref={root}
      {...pointerHandlers}
      className={`grove-board grove-board--pane-${pane}${assistive ? ' grove-board--assistive' : ''}${assistive || contrast ? ' grove-board--contrast' : ''}`}
    >
      <header className="grove-intro">
        <div>
          <p className="grove-eyebrow">One plant. A world of connections.</p>
          <h2>
            {playing
              ? 'Follow the family tree.'
              : playState.status === 'won'
                ? 'A family resemblance.'
                : 'Meet the mystery plant.'}
          </h2>
          <p>Find the hidden species in {puzzle.maxGuesses} guesses.</p>
          <p className="grove-par">Par {readLocalPar(puzzle.difficulty)}</p>
          {softness && (
            <p className="grove-softness" role="status">
              {softness}
            </p>
          )}
        </div>
        <div className="grove-budget">
          <strong>{puzzle.maxGuesses - playState.guesses.length}</strong>
          <span>guesses left</span>
        </div>
      </header>
      <div className="grove-pane-tabs" role="tablist" aria-label="Board panes">
        <button
          type="button"
          className="grove-button encore-focus-ring"
          aria-pressed={pane === 'list'}
          {...buttonProps('pane-list')}
        >
          List
        </button>
        <button
          type="button"
          className="grove-button encore-focus-ring"
          aria-pressed={pane === 'tree'}
          {...buttonProps('pane-tree')}
        >
          Tree
        </button>
      </div>
      <div className="grove-grid">
        <aside className="grove-controls" aria-label="Guesses and clues">
          {playing ? (
            <div className="grove-search" aria-busy={submitting}>
              {recent.length > 0 && (
                <ul className="grove-recent" aria-label="Recent guesses">
                  {recent.map((plant) => {
                    const text = labelFor(plant);
                    return (
                      <li key={plant.id}>
                        <button
                          type="button"
                          className="grove-recent__chip encore-focus-ring"
                          {...buttonProps(`recent:${plant.id}`)}
                        >
                          {text.primary}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <label htmlFor={`${id}-search`}>Plant name</label>
              {context.mode === 'practice' && (
                <div className="grove-class-filter" role="group" aria-label="Filter by class">
                  <button
                    type="button"
                    className="grove-button encore-focus-ring"
                    aria-pressed={classId === null}
                    {...buttonProps('class:all')}
                  >
                    All
                  </button>
                  {classes.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      className="grove-button encore-focus-ring"
                      aria-pressed={classId === entry.id}
                      {...buttonProps(`class:${entry.id}`)}
                    >
                      {entry.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="grove-search-row">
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
                          `You have already guessed ${resolvedPlant?.name} (Guess #${guessedIndex + 1}). Try another species.`,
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
                  className="grove-button grove-button--primary encore-focus-ring"
                  disabled={!query.trim() || submitting || isAlreadyGuessed}
                  title={isAlreadyGuessed ? 'This plant has already been guessed' : undefined}
                  {...buttonProps('guess')}
                >
                  {submitting ? 'Loading' : 'Guess'}
                </button>
              </div>
              <p id={`${id}-search-help`} className="grove-search-help">
                {LIBRARY_MANIFEST.speciesCount.toLocaleString('en-GB')} species. Use arrow keys to
                choose, then Enter.
              </p>
              <ul
                id={`${id}-suggestions`}
                role="listbox"
                aria-label="Plant suggestions"
                className="grove-suggestions"
                hidden={!suggestions.length}
              >
                {suggestions.map((plant, index) => {
                  const text = labelFor(plant);
                  return (
                    <li key={plant.id} role="presentation">
                      <button
                        type="button"
                        role="option"
                        aria-selected={active === index}
                        id={`${id}-option-${index}`}
                        className="encore-focus-ring"
                        {...buttonProps(`select:${plant.id}`)}
                      >
                        <strong>{text.primary}</strong>
                        {text.secondary && <i>{text.secondary}</i>}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {(message || isAlreadyGuessed) && (
                <p className="grove-message" role="alert">
                  {message ||
                    `You have already guessed ${resolvedPlant?.name} (Guess #${guessedIndex + 1}). Try another species.`}
                </p>
              )}
              {remote.query === query && !selected && remote.status === 'loading' && (
                <p className="grove-search-status" role="status">
                  Searching the species library...
                </p>
              )}
              {remote.query === query && !selected && remote.status === 'error' && (
                <div className="grove-search-status" role="status">
                  The wider library is unavailable. Familiar plants still work.{' '}
                  <button
                    type="button"
                    className="grove-button encore-focus-ring"
                    {...buttonProps('retry')}
                  >
                    Retry search
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grove-answer" role="status">
              <p className="grove-eyebrow">The mystery species</p>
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
              <p className="grove-par-line">
                {formatParLine(playState.guesses.length, par, puzzle.difficulty)}
              </p>
              {missed && (
                <p>
                  Shortest missed branch: {missed.name} ({missed.rank}).
                </p>
              )}
              {ladder.length > 0 && (
                <div className="grove-ladder">
                  <p className="grove-eyebrow">Rank ladder</p>
                  <ol>
                    {ladder.map((row) => (
                      <li key={row.index}>{ladderLine(row, spoil, nameStyle)}</li>
                    ))}
                  </ol>
                  <button
                    type="button"
                    className="grove-button encore-focus-ring"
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
          <p className="grove-feedback" role="status" aria-live="polite">
            {message || resultMessage}
          </p>
          {showCoach && latest && (
            <div className="grove-coach" role="status">
              <p>
                {coachMessage(
                  latest.correct ? 'species' : getTaxon(latest.sharedTaxonId).rank,
                  latest.correct ? latestLabel : getTaxon(latest.sharedTaxonId).name,
                )}
              </p>
              <button
                type="button"
                className="grove-button encore-focus-ring"
                {...buttonProps('coach-dismiss')}
              >
                Got it
              </button>
            </div>
          )}
          <div className="grove-clue" role="status" aria-live="polite">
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
            <div className="grove-history-feed" aria-label="Previous guesses summary">
              <div className="grove-history-feed__header">
                <span className="grove-history-feed__title">Guesses Made</span>
                <span className="grove-history-feed__badge">
                  {playState.guesses.length} / {puzzle.maxGuesses}
                </span>
              </div>
              <ul className="grove-history-feed__list">
                {playState.guesses.map((guess, index) => {
                  const plant = getGuessedPlant(playState, guess.plantId);
                  const taxon = getTaxon(guess.sharedTaxonId);
                  const text = labelFor(plant);
                  const phrase = sameRankCopy(taxon.rank, guess.correct);
                  return (
                    <li key={guess.plantId} className="grove-history-feed__item">
                      <button
                        type="button"
                        className="grove-history-feed__btn encore-focus-ring"
                        title={`Inspect details for ${text.primary}`}
                        {...buttonProps(`wiki:${plant.id}`)}
                        onClick={() => setWikiId(plant.id)}
                      >
                        <span className="grove-history-feed__num">#{index + 1}</span>
                        <div className="grove-history-feed__info">
                          <strong>{text.primary}</strong>
                          <small>{guess.correct ? phrase : `${phrase} (${taxon.name})`}</small>
                        </div>
                        <span
                          className={`grove-history-feed__status ${guess.correct ? 'grove-history-feed__status--won' : ''}`}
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
          {wiki && wikiPlant && (
            <section className="grove-wiki grove-detail-sheet" aria-label="Species notes">
              <h3>{labelFor(wikiPlant).primary}</h3>
              {labelFor(wikiPlant).secondary && (
                <p>
                  <i>{labelFor(wikiPlant).secondary}</i>
                </p>
              )}
              <p>{wiki.extract}</p>
              <button
                type="button"
                className="grove-button encore-focus-ring"
                {...buttonProps('wiki-close')}
              >
                Close notes
              </button>
            </section>
          )}
          <div className="grove-trail" aria-label="Known classification">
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
            <div className="grove-give-up">
              {confirmGiveUp ? (
                <>
                  <p>Reveal the plant and end this round?</p>
                  <button
                    type="button"
                    className="grove-button encore-focus-ring"
                    {...buttonProps('confirm')}
                  >
                    Reveal and finish
                  </button>
                  <button
                    type="button"
                    className="grove-button encore-focus-ring"
                    {...buttonProps('cancel')}
                  >
                    Keep playing
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="grove-button encore-focus-ring"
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
        <section className="grove-diagram" aria-label="Plant relationships">
          <div className="grove-view-controls" role="group" aria-label="Feedback view">
            <button
              type="button"
              aria-pressed={view === 'tree'}
              className="grove-button encore-focus-ring"
              {...buttonProps('tree')}
            >
              Tree
            </button>
            <button
              type="button"
              aria-pressed={view === 'table'}
              className="grove-button encore-focus-ring"
              {...buttonProps('table')}
            >
              Table
            </button>
            <button
              type="button"
              className="grove-button encore-focus-ring"
              {...buttonProps('zoom-out')}
            >
              -
            </button>
            <button
              type="button"
              className="grove-button encore-focus-ring"
              {...buttonProps('zoom-in')}
            >
              +
            </button>
            <button
              type="button"
              className="grove-button encore-focus-ring"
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
            playState.guesses.every((guess) => curatedIds.has(guess.plantId)) ? (
              <GroveFocusTree
                ref={tree}
                state={playState}
                shakeId={shakeId}
                nameStyle={nameStyle}
                onInspect={setWikiId}
              />
            ) : (
              <GroveTree ref={tree} state={playState} buttonProps={buttonProps} />
            )
          ) : (
            <div className="grove-table-wrap">
              <table className="grove-table">
                <caption>Guess history</caption>
                <thead>
                  <tr>
                    <th scope="col">Guess</th>
                    <th scope="col">Plant</th>
                    <th scope="col">Closest shared group</th>
                  </tr>
                </thead>
                <tbody>
                  {playState.guesses.map((guess, index) => {
                    const plant = getGuessedPlant(playState, guess.plantId);
                    const taxon = getTaxon(guess.sharedTaxonId);
                    const text = labelFor(plant);
                    return (
                      <tr key={guess.plantId}>
                        <td>{index + 1}</td>
                        <th scope="row">
                          <button
                            type="button"
                            className="grove-table-plant-btn encore-focus-ring"
                            title={`Inspect details for ${text.primary}`}
                            {...buttonProps(`wiki:${guess.plantId}`)}
                            onClick={() => setWikiId(guess.plantId)}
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
      <p className="grove-source">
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
