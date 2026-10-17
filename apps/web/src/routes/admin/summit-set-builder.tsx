import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  NATURES,
  RULESET_IDS,
  STAT_IDS,
  statLabel,
  type RulesetId,
  type StatTable,
} from '@encore/game-summit';
import { smogonFormats } from '@encore/game-summit/smogon';
import type { SummitPoolDraftSummary } from '@encore/shared';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';
import './summit-set-builder.css';
import {
  mergeCart,
  cartText,
  readWorkspace,
  setFingerprint,
  WORKSPACE_KEY,
  type CartSet,
} from './set-builder-workspace.js';

const NATURE_NAMES = Object.keys(NATURES).map((n) => n[0]!.toUpperCase() + n.slice(1));
const fill = (n: number): StatTable => ({ hp: n, atk: n, def: n, spa: n, spd: n, spe: n });

type Mode = 'build' | 'import' | 'smogon';

interface ReviewedSet {
  species: string;
  showdown: string;
  problems: string[];
  name?: string;
}

export function AdminSummitSetBuilder() {
  const [saved] = useState(readWorkspace);
  const [ruleset, setRuleset] = useState<RulesetId>(saved?.ruleset ?? 'gen3');
  const [mode, setMode] = useState<Mode>('build');
  const [loadingDex, setLoadingDex] = useState(true);
  const [dexError, setDexError] = useState<string | null>(null);
  const [dexRetry, setDexRetry] = useState(0);
  const [query, setQuery] = useState('');
  const [speciesId, setSpeciesId] = useState('');
  const [ability, setAbility] = useState('');
  const [item, setItem] = useState<string | null>(null);
  const [nature, setNature] = useState('Serious');
  const [evs, setEvs] = useState<StatTable>(fill(0));
  const [ivs, setIvs] = useState<StatTable>(
    fill(Number(saved?.ruleset.slice(3) ?? 3) <= 2 ? 30 : 31),
  );
  const [moves, setMoves] = useState<string[]>(['', '', '', '']);
  const [setId, setSetId] = useState('');
  const [tags, setTags] = useState('');
  const [weight, setWeight] = useState('');
  const [paste, setPaste] = useState(saved?.paste ?? '');
  const [reviews, setReviews] = useState<ReviewedSet[]>([]);
  const [format, setFormat] = useState('gen3ou');
  const [smogonSets, setSmogonSets] = useState<ReviewedSet[]>([]);
  const [cart, setCart] = useState<CartSet[]>(saved?.cart ?? []);
  const [poolId, setPoolId] = useState(saved?.poolId ?? 'gen3-expanded');
  const [poolVersion, setPoolVersion] = useState(saved?.poolVersion ?? '5');
  const [poolName, setPoolName] = useState(saved?.poolName ?? '');
  const [note, setNote] = useState(saved?.note ?? '');
  const [source, setSource] = useState(saved?.source ?? '');
  const [cartQuery, setCartQuery] = useState('');
  const [undo, setUndo] = useState<{ cart: CartSet[]; source?: string } | null>(null);
  const [storageError, setStorageError] = useState(false);
  const lookupSequence = useRef(0);
  const smogonCache = useRef(new Map<string, ReviewedSet[]>());
  const searchInput = useRef<HTMLInputElement>(null);
  const [drafts, setDrafts] = useState<SummitPoolDraftSummary[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [dex, setDex] = useState<Awaited<ReturnType<typeof loadDex>> | null>(null);

  const formats = useMemo(() => smogonFormats(ruleset), [ruleset]);
  const gb = Number(ruleset.slice(3)) <= 2;

  useEffect(() => {
    try {
      localStorage.setItem(
        WORKSPACE_KEY,
        JSON.stringify({ ruleset, cart, source, paste, poolId, poolVersion, poolName, note }),
      );
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [ruleset, cart, source, paste, poolId, poolVersion, poolName, note]);

  useEffect(() => {
    lookupSequence.current++;
    setSmogonSets([]);
    setLookupBusy(false);
  }, [speciesId, format, ruleset]);

  useEffect(() => {
    let cancel = false;
    setLoadingDex(true);
    setDexError(null);
    setDex(null);
    void loadDex(ruleset)
      .then((next) => {
        if (!cancel) setDex(next);
      })
      .catch((e: Error) => {
        if (!cancel) setDexError(e.message);
      })
      .finally(() => {
        if (!cancel) setLoadingDex(false);
      });
    return () => {
      cancel = true;
    };
  }, [ruleset, dexRetry]);

  useEffect(() => {
    if (!formats.some((entry) => entry.id === format)) setFormat(formats[0]!.id);
  }, [formats, format]);

  const species = useMemo(() => dex?.species ?? [], [dex]);
  const hits = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle.length < 2) return [];
    return species
      .filter((s) => s.name.toLowerCase().includes(needle) || s.id.includes(needle))
      .slice(0, 40);
  }, [species, query]);
  const current = species.find((s) => s.id === speciesId) ?? null;
  const evTotal = STAT_IDS.reduce((sum, stat) => sum + (evs[stat] || 0), 0);

  function clearInProgress() {
    lookupSequence.current++;
    setUndo(null);
    setSpeciesId('');
    setQuery('');
    setAbility('');
    setItem(null);
    setNature('Serious');
    setEvs(fill(0));
    setIvs(fill(31));
    setMoves(['', '', '', '']);
    setPaste('');
    setReviews([]);
    setSmogonSets([]);
    setCart([]);
    setSource('');
    setMessage(null);
    setError(null);
  }

  function chooseSpecies(id: string) {
    const next = species.find((s) => s.id === id);
    setSpeciesId(id);
    setAbility(next?.abilities[0]?.id ?? '');
    setMoves(['', '', '', '']);
    setError(null);
  }

  function rememberUndo(includeSource = false) {
    setUndo({ cart, ...(includeSource ? { source } : {}) });
  }

  function addRows(rows: ReviewedSet[]) {
    const problem = metaProblem();
    if (problem) {
      setError(problem);
      return;
    }
    const eligible = rows.filter((row) => !row.problems.length && row.showdown.trim());
    const incoming = eligible.map((row, index) => ({
      key: crypto.randomUUID(),
      species: row.species,
      showdown: row.showdown,
      setId: setId.trim() && eligible.length > 1 ? `${setId.trim()}-${index + 1}` : setId,
      tags,
      weight,
    }));
    const result = mergeCart(cart, incoming);
    if (result.added) {
      rememberUndo();
      setCart(result.cart);
    }
    setMessage(
      `${result.added} set${result.added === 1 ? '' : 's'} added. ${result.skipped} duplicate${result.skipped === 1 ? '' : 's'} skipped.`,
    );
    setError(null);
  }

  function editImport(text: string) {
    setError(null);
    setPaste(text);
    setReviews([]);
    setMode('import');
    setMessage('Edit the imported text, then check sets again. The cart is unchanged.');
  }

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Copied.');
      setError(null);
    } catch {
      setError('Could not copy. You can select the text or download it.');
    }
  }

  function downloadText(text: string, filename: string) {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function metaProblem(): string | null {
    if (weight.trim() && (!Number.isFinite(Number(weight)) || Number(weight) <= 0)) {
      return 'Weight must be a positive number.';
    }
    return null;
  }

  function pushCart(speciesName: string, showdown: string) {
    addRows([{ species: speciesName, showdown, problems: [] }]);
  }

  function addBuilt() {
    if (!dex || !current) {
      setError('Pick a Pokémon.');
      return;
    }
    const input = {
      species: current.id,
      ability: gb ? '' : ability,
      item,
      nature: gb ? '' : nature,
      evs,
      ivs,
      moves: moves.filter(Boolean),
    };
    const problems = dex.customSetProblems(input, dex.data);
    if (problems.length) {
      setError(problems.join(' '));
      return;
    }
    pushCart(current.name, dex.customSetShowdown(input, dex.data));
  }

  function reviewPaste() {
    if (!dex) return;
    setReviews(dex.reviewImportedSets(paste, dex.data));
    setError(null);
    setMessage(null);
  }

  async function lookupSmogon() {
    if (!dex || !current) {
      setError('Pick a Pokémon first.');
      return;
    }
    const sequence = ++lookupSequence.current;
    const cacheKey = `${format}:${current.id}`;
    const cached = smogonCache.current.get(cacheKey);
    if (cached) {
      setSmogonSets(cached);
      setMessage('Loaded cached sets.');
      return;
    }
    setLookupBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await adminApi.summitSmogonSets(format, current.name);
      if (sequence !== lookupSequence.current) return;
      const rows = result.sets.map((set) => {
        const [review] = dex.reviewImportedSets(set.showdown, dex.data);
        return {
          name: set.name,
          species: review?.species ?? current.name,
          showdown: review?.showdown ?? set.showdown,
          problems: review?.problems ?? [],
        };
      });
      smogonCache.current.set(cacheKey, rows);
      setSmogonSets(rows);
      setMessage(
        result.sets.length
          ? `${result.sets.length} Smogon sets for ${current.name}.`
          : `No Smogon sets for ${current.name}.`,
      );
    } catch (e) {
      if (sequence !== lookupSequence.current) return;
      setSmogonSets([]);
      setError(e instanceof Error ? e.message : 'Smogon lookup failed.');
    } finally {
      if (sequence === lookupSequence.current) setLookupBusy(false);
    }
  }

  async function loadDrafts() {
    setBusy(true);
    setError(null);
    try {
      setDrafts((await adminApi.summitPoolDrafts()).drafts);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load shared drafts.');
    } finally {
      setBusy(false);
    }
  }

  async function loadSharedDraft(id: string) {
    setBusy(true);
    setError(null);
    try {
      const { draft } = await adminApi.summitPoolDraft(id);
      const { inspectPoolDraft } = await import('@encore/game-summit/pool-draft');
      const info = inspectPoolDraft(draft.source);
      if (info.ruleset !== ruleset) {
        throw new Error(`That draft is ${info.ruleset}. Switch rulesets before loading it.`);
      }
      setSource(draft.source);
      setUndo(null);
      setPoolId(info.id);
      setPoolVersion(String(info.version));
      setMessage(`Loaded ${info.id} v${info.version}. Saving stores a new draft.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the draft.');
    } finally {
      setBusy(false);
    }
  }

  async function appendCart() {
    if (!cart.length) return;
    setBusy(true);
    setError(null);
    try {
      const { appendSetsToPoolDraft } = await import('@encore/game-summit/pool-draft');
      const entries = cart.map((item) => {
        const tagsList = item.tags
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean);
        const weightRaw = item.weight.trim();
        return {
          showdown: item.showdown,
          meta: {
            ...(item.setId.trim() ? { id: item.setId.trim() } : {}),
            ...(tagsList.length ? { tags: tagsList } : {}),
            ...(weightRaw ? { weight: Number(weightRaw) } : {}),
          },
        };
      });
      const next = appendSetsToPoolDraft(
        source.trim() ? source.trimEnd() + '\n' : headerText(),
        entries,
      );
      rememberUndo(true);
      setSource(next);
      setCart([]);
      setMessage(
        'Cart appended. Copy, download, or save the draft. Publication still runs offline.',
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not append the cart.');
    } finally {
      setBusy(false);
    }
  }

  function headerText(): string {
    const id = poolId.trim();
    const version = Number(poolVersion);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
      throw new Error('Pool id must be lowercase kebab-case.');
    }
    if (!Number.isInteger(version) || version < 1)
      throw new Error('Version must be a positive integer.');
    const name = poolName.trim();
    return `# id: ${id} | ruleset: ${ruleset} | version: ${version}${name ? ` | name: ${name}` : ''}\n`;
  }

  async function copySource() {
    try {
      await navigator.clipboard.writeText(source);
      setMessage('Draft copied.');
      setError(null);
    } catch {
      setError('Could not copy the draft.');
    }
  }

  function downloadSource() {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${poolId.trim() || 'pool'}-v${poolVersion.trim() || '1'}.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function saveDraft() {
    setBusy(true);
    setError(null);
    try {
      const { draft } = await adminApi.saveSummitPoolDraft(source, note);
      setDrafts((current) => [draft, ...(current ?? [])]);
      setMessage(`Saved ${draft.poolId} v${draft.poolVersion} for staff.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the draft.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminPage title="Build sets">
      <p className="admin-shell__muted">
        Build a legal set, paste Showdown text, or pull a Smogon analysis set. The cart becomes a
        pool draft. Publication still runs offline with <code>summit:content</code>. A set whose
        mechanic is missing or pending can be drafted, and the freeze will refuse it until the set
        is swapped or coverage exists. <Link to="/admin/pokemon">Back to Pokémon</Link>
      </p>

      <div className="admin-set-builder__row">
        <p className="admin-shell__muted" role="status">
          {storageError
            ? 'Local recovery is unavailable. Copy or download your work before leaving.'
            : 'Cart, import text and pool draft are saved on this device automatically.'}
        </p>
        <label>
          Ruleset
          <select
            className="encore-focus-ring"
            value={ruleset}
            aria-label="Ruleset"
            disabled={busy}
            onChange={(e) => {
              if (
                (cart.length || source.trim() || paste.trim()) &&
                !window.confirm(
                  'Switch rulesets and clear this cart, import and draft? Download anything you want to keep first.',
                )
              )
                return;
              setRuleset(e.target.value as RulesetId);
              clearInProgress();
              setIvs(fill(Number(e.target.value.slice(3)) <= 2 ? 30 : 31));
              setPoolId(`${e.target.value}-expanded`);
              setPoolVersion('1');
              setPoolName('');
              setNote('');
            }}
          >
            {RULESET_IDS.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
      </div>
      {loadingDex ? <p className="admin-shell__muted">Loading the {ruleset} dex…</p> : null}
      {dexError ? (
        <div role="alert">
          <p className="admin-page__error">{dexError}</p>
          <button
            type="button"
            className="admin-btn encore-focus-ring"
            onClick={() => setDexRetry((value) => value + 1)}
          >
            Retry dex loading
          </button>
        </div>
      ) : null}

      {message ? <p role="status">{message}</p> : null}
      {error ? (
        <p className="admin-page__error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="admin-set-builder__modes" role="tablist" aria-label="Set source">
        {(
          [
            ['build', 'Build'],
            ['import', 'Import'],
            ['smogon', 'Smogon'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            className="admin-btn encore-focus-ring"
            onClick={() => setMode(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="admin-set-builder">
        <label>
          Search the dex
          <input
            ref={searchInput}
            className="encore-focus-ring"
            value={query}
            placeholder="At least two letters"
            aria-label="Search the dex"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && hits[0]) {
                e.preventDefault();
                chooseSpecies(hits[0].id);
              }
              if (e.key === 'Escape') setQuery('');
            }}
          />
        </label>
        {hits.length ? (
          <ul className="admin-set-builder__hits">
            {hits.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className={`admin-set-builder__hit encore-focus-ring${s.id === speciesId ? ' admin-set-builder__hit--on' : ''}`}
                  onClick={() => chooseSpecies(s.id)}
                >
                  {s.name}
                  <span className="admin-shell__muted"> {s.types.join(' / ')}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : query.trim().length >= 2 ? (
          <p className="admin-empty">No species match.</p>
        ) : null}
        {current ? (
          <p className="admin-shell__muted">
            Selected: <strong>{current.name}</strong> ({current.types.join(' / ')}){' '}
            <button
              type="button"
              className="admin-btn encore-focus-ring"
              onClick={() => {
                setQuery('');
                searchInput.current?.focus();
              }}
            >
              Find another
            </button>
          </p>
        ) : null}

        {mode === 'build' && current ? (
          <section className="admin-set-builder__panel" aria-label="Build a set">
            <h2>{current.name}</h2>
            <div className="admin-set-builder__grid">
              {gb ? null : (
                <label>
                  Ability
                  <select
                    className="encore-focus-ring"
                    value={ability}
                    onChange={(e) => setAbility(e.target.value)}
                  >
                    {current.abilities.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Item
                <select
                  className="encore-focus-ring"
                  value={item ?? ''}
                  onChange={(e) => setItem(e.target.value || null)}
                >
                  <option value="">None</option>
                  {(dex?.items ?? []).map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name}
                    </option>
                  ))}
                </select>
              </label>
              {gb ? null : (
                <label>
                  Nature
                  <select
                    className="encore-focus-ring"
                    value={nature}
                    onChange={(e) => setNature(e.target.value)}
                  >
                    {NATURE_NAMES.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <fieldset className="admin-set-builder__moves">
              <legend>Moves</legend>
              {moves.map((move, slot) => (
                <select
                  key={slot}
                  aria-label={`Move ${slot + 1}`}
                  className="encore-focus-ring"
                  value={move}
                  onChange={(e) =>
                    setMoves((list) => list.map((m, i) => (i === slot ? e.target.value : m)))
                  }
                >
                  <option value="">(none)</option>
                  {current.moves.map((m) => (
                    <option
                      key={m.id}
                      value={m.id}
                      disabled={moves.some((picked, index) => index !== slot && picked === m.id)}
                    >
                      {m.name}
                    </option>
                  ))}
                </select>
              ))}
            </fieldset>
            <fieldset className="admin-set-builder__evs">
              <legend>EVs ({evTotal} of 510)</legend>
              {STAT_IDS.map((stat) => (
                <label key={stat}>
                  {statLabel(stat)}
                  <input
                    className="encore-focus-ring"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={252}
                    step={4}
                    value={evs[stat]}
                    aria-label={`${statLabel(stat)} EVs`}
                    onChange={(e) =>
                      setEvs((currentEvs) => ({
                        ...currentEvs,
                        [stat]: Math.trunc(Number(e.target.value) || 0),
                      }))
                    }
                  />
                </label>
              ))}
            </fieldset>
            <p className={evTotal > 510 ? 'admin-page__error' : 'admin-shell__muted'} role="status">
              {evTotal > 510
                ? `${evTotal - 510} EVs over the limit`
                : `${510 - evTotal} EVs remaining`}
            </p>
            <div className="admin-toolbar" aria-label="EV presets">
              <button
                type="button"
                className="admin-btn encore-focus-ring"
                onClick={() => setEvs({ ...fill(0), atk: 252, spe: 252, hp: 4 })}
              >
                Physical sweeper
              </button>
              <button
                type="button"
                className="admin-btn encore-focus-ring"
                onClick={() => setEvs({ ...fill(0), spa: 252, spe: 252, hp: 4 })}
              >
                Special sweeper
              </button>
              <button
                type="button"
                className="admin-btn encore-focus-ring"
                onClick={() => setEvs({ ...fill(0), hp: 252, def: 252, spd: 4 })}
              >
                Physical wall
              </button>
              <button
                type="button"
                className="admin-btn encore-focus-ring"
                onClick={() => setEvs({ ...fill(0), hp: 252, spd: 252, def: 4 })}
              >
                Special wall
              </button>
              <button
                type="button"
                className="admin-btn encore-focus-ring"
                onClick={() => setEvs(fill(0))}
              >
                Reset EVs
              </button>
            </div>
            <details>
              <summary>IVs and speed tuning</summary>
              <fieldset className="admin-set-builder__evs">
                <legend>IVs {gb ? '(even values only)' : '(0-31)'}</legend>
                {STAT_IDS.map((stat) => (
                  <label key={stat}>
                    {statLabel(stat)}
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={gb ? 30 : 31}
                      step={gb ? 2 : 1}
                      value={ivs[stat]}
                      aria-label={`${statLabel(stat)} IVs`}
                      onChange={(e) =>
                        setIvs((value) => ({
                          ...value,
                          [stat]: Math.trunc(Number(e.target.value) || 0),
                        }))
                      }
                    />
                  </label>
                ))}
              </fieldset>
              <div className="admin-toolbar">
                <button
                  type="button"
                  className="admin-btn encore-focus-ring"
                  onClick={() => setIvs(fill(gb ? 30 : 31))}
                >
                  Max IVs
                </button>
                <button
                  type="button"
                  className="admin-btn encore-focus-ring"
                  onClick={() => setIvs((value) => ({ ...value, atk: 0 }))}
                >
                  0 Attack IVs
                </button>
                <button
                  type="button"
                  className="admin-btn encore-focus-ring"
                  onClick={() => setIvs((value) => ({ ...value, spe: 0 }))}
                >
                  0 Speed IVs
                </button>
              </div>
            </details>
            {gb ? (
              <p className="admin-shell__muted">
                Gen 1-2 sets have no ability or nature. Blank EVs become max stat experience when
                the pool is compiled. IVs stay even DVs.
              </p>
            ) : null}
            <button
              type="button"
              className="admin-btn admin-btn--primary encore-focus-ring"
              onClick={addBuilt}
            >
              Add to cart
            </button>
          </section>
        ) : null}

        {mode === 'import' ? (
          <section className="admin-set-builder__panel" aria-label="Import sets">
            <h2>Import</h2>
            <label>
              Showdown sets
              <textarea
                className="encore-focus-ring"
                value={paste}
                aria-label="Showdown sets"
                placeholder={
                  'Gyarados @ Leftovers\nAbility: Intimidate\nAdamant Nature\n- Dragon Dance'
                }
                onChange={(e) => {
                  setPaste(e.target.value);
                  setReviews([]);
                }}
              />
            </label>
            <label>
              Import a text file
              <input
                type="file"
                accept=".txt,.text,text/plain"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  if (file.size > 2_000_000) {
                    setError('Choose a text file smaller than 2 MB.');
                    return;
                  }
                  try {
                    editImport(await file.text());
                  } catch {
                    setError('Could not read that file.');
                  }
                }}
              />
            </label>
            <button
              type="button"
              className="admin-btn encore-focus-ring"
              disabled={!paste.trim() || !dex}
              onClick={reviewPaste}
            >
              Check sets
            </button>
            <ReviewList
              rows={reviews}
              onAdd={pushCart}
              onAddAll={addRows}
              cart={cart}
              onEdit={editImport}
              onCopy={copyText}
            />
          </section>
        ) : null}

        {mode === 'smogon' ? (
          <section className="admin-set-builder__panel" aria-label="Smogon sets">
            <h2>Smogon</h2>
            <p className="admin-shell__muted">
              {current
                ? `Sets for ${current.name}. When a slot lists several options, the first one is used.`
                : 'Search and pick a Pokémon, then choose a format.'}
            </p>
            <div className="admin-set-builder__row">
              <label>
                Format
                <select
                  className="encore-focus-ring"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                >
                  {formats.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="admin-btn encore-focus-ring"
                disabled={busy || lookupBusy || !current}
                onClick={() => void lookupSmogon()}
              >
                {lookupBusy ? 'Loading…' : 'Load sets'}
              </button>
            </div>
            <ReviewList
              rows={smogonSets}
              onAdd={pushCart}
              onAddAll={addRows}
              cart={cart}
              onEdit={editImport}
              onCopy={copyText}
            />
          </section>
        ) : null}

        <MetaFields
          setId={setId}
          tags={tags}
          weight={weight}
          onId={setSetId}
          onTags={setTags}
          onWeight={setWeight}
        />

        <section className="admin-set-builder__panel" aria-label="Cart">
          <h2>Cart ({cart.length})</h2>
          <p className="admin-shell__muted">
            {new Set(cart.map((row) => row.species)).size} unique Pokémon. Alternate sets are kept;
            exact duplicates are skipped.
          </p>
          <div className="admin-toolbar">
            <button
              type="button"
              className="admin-btn encore-focus-ring"
              disabled={!undo}
              onClick={() => {
                if (!undo) return;
                setCart(undo.cart);
                if (undo.source !== undefined) setSource(undo.source);
                setUndo(null);
                setMessage('Last cart action undone.');
              }}
            >
              Undo last cart action
            </button>
            <button
              type="button"
              className="admin-btn encore-focus-ring"
              disabled={!cart.length}
              onClick={() => void copyText(cartText(cart))}
            >
              Copy cart
            </button>
            <button
              type="button"
              className="admin-btn encore-focus-ring"
              disabled={!cart.length}
              onClick={() => downloadText(cartText(cart), `${ruleset}-cart.txt`)}
            >
              Download cart
            </button>
            <button
              type="button"
              className="admin-btn encore-focus-ring"
              disabled={!cart.length}
              onClick={() => {
                rememberUndo();
                setCart([]);
                setMessage('Cart cleared. Use Undo to restore it.');
              }}
            >
              Clear cart
            </button>
          </div>
          {cart.length ? (
            <label>
              Filter cart
              <input
                className="encore-focus-ring"
                value={cartQuery}
                onChange={(e) => setCartQuery(e.target.value)}
                placeholder="Pokémon, move, item or tag"
              />
            </label>
          ) : null}
          {cart.length ? (
            <ul className="admin-set-builder__cart">
              {cart
                .filter((item) =>
                  `${item.species} ${item.showdown} ${item.tags}`
                    .toLowerCase()
                    .includes(cartQuery.toLowerCase()),
                )
                .map((item) => (
                  <li key={item.key}>
                    <strong>{item.species}</strong>
                    <pre>{item.showdown}</pre>
                    <MetaFields
                      setId={item.setId}
                      tags={item.tags}
                      weight={item.weight}
                      onId={(value) =>
                        setCart((list) =>
                          list.map((row) =>
                            row.key === item.key ? { ...row, setId: value } : row,
                          ),
                        )
                      }
                      onTags={(value) =>
                        setCart((list) =>
                          list.map((row) => (row.key === item.key ? { ...row, tags: value } : row)),
                        )
                      }
                      onWeight={(value) =>
                        setCart((list) =>
                          list.map((row) =>
                            row.key === item.key ? { ...row, weight: value } : row,
                          ),
                        )
                      }
                    />
                    <button
                      type="button"
                      className="admin-btn encore-focus-ring"
                      onClick={() => editImport(item.showdown)}
                    >
                      Edit as import
                    </button>
                    <button
                      type="button"
                      className="admin-btn encore-focus-ring"
                      onClick={() => void copyText(cartText([item]))}
                    >
                      Copy set
                    </button>
                    <button
                      type="button"
                      className="admin-btn encore-focus-ring"
                      onClick={() => {
                        rememberUndo();
                        setCart((list) => list.filter((entry) => entry.key !== item.key));
                      }}
                    >
                      Remove
                    </button>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="admin-shell__muted">No sets yet.</p>
          )}
        </section>

        <section
          className="admin-set-builder__draft admin-set-builder__panel"
          aria-label="Pool draft"
        >
          <h2>Pool draft</h2>
          <p className="admin-shell__muted">
            Append the cart onto a new header or a loaded shared draft. Saving needs at least six
            sets and a version above the frozen pool.
          </p>
          <div className="admin-set-builder__grid">
            <label>
              Pool id
              <input
                className="encore-focus-ring"
                value={poolId}
                onChange={(e) => setPoolId(e.target.value)}
              />
            </label>
            <label>
              Version
              <input
                className="encore-focus-ring"
                value={poolVersion}
                inputMode="numeric"
                onChange={(e) => setPoolVersion(e.target.value)}
              />
            </label>
            <label>
              Name
              <input
                className="encore-focus-ring"
                value={poolName}
                placeholder="optional"
                onChange={(e) => setPoolName(e.target.value)}
              />
            </label>
          </div>
          <div className="admin-toolbar">
            <button
              type="button"
              className="admin-btn admin-btn--primary encore-focus-ring"
              disabled={busy || cart.length === 0}
              onClick={() => void appendCart()}
            >
              Append to pool draft
            </button>
            <button
              type="button"
              className="admin-btn encore-focus-ring"
              disabled={busy}
              onClick={() => void loadDrafts()}
            >
              Load shared drafts
            </button>
          </div>
          {drafts ? (
            <ul className="admin-feed">
              {drafts.map((draft) => (
                <li key={draft.id}>
                  <button
                    type="button"
                    className="admin-btn encore-focus-ring"
                    disabled={busy}
                    onClick={() => void loadSharedDraft(draft.id)}
                  >
                    Use {draft.poolId} v{draft.poolVersion}
                  </button>
                  <span className="admin-shell__muted">
                    {' '}
                    {draft.ruleset}, {draft.setCount} sets
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <label>
            Draft text
            <textarea
              className="encore-focus-ring"
              value={source}
              aria-label="Draft text"
              onChange={(e) => {
                setSource(e.target.value);
                setUndo(null);
              }}
            />
          </label>
          <label>
            Note
            <input
              className="encore-focus-ring"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="admin-toolbar">
            <button
              type="button"
              className="admin-btn encore-focus-ring"
              disabled={!source.trim()}
              onClick={() => void copySource()}
            >
              Copy
            </button>
            <button
              type="button"
              className="admin-btn encore-focus-ring"
              disabled={!source.trim()}
              onClick={downloadSource}
            >
              Download
            </button>
            <button
              type="button"
              className="admin-btn admin-btn--primary encore-focus-ring"
              disabled={busy || !source.trim()}
              onClick={() => void saveDraft()}
            >
              Save shared draft
            </button>
          </div>
        </section>
      </div>
    </AdminPage>
  );
}

function MetaFields({
  setId,
  tags,
  weight,
  onId,
  onTags,
  onWeight,
}: {
  setId: string;
  tags: string;
  weight: string;
  onId: (value: string) => void;
  onTags: (value: string) => void;
  onWeight: (value: string) => void;
}) {
  return (
    <div className="admin-set-builder__grid">
      <label>
        Set id
        <input
          className="encore-focus-ring"
          value={setId}
          placeholder="optional"
          onChange={(e) => onId(e.target.value)}
        />
      </label>
      <label>
        Tags
        <input
          className="encore-focus-ring"
          value={tags}
          placeholder="physical, setup"
          onChange={(e) => onTags(e.target.value)}
        />
      </label>
      <label>
        Weight
        <input
          className="encore-focus-ring"
          value={weight}
          placeholder="1"
          onChange={(e) => onWeight(e.target.value)}
        />
      </label>
    </div>
  );
}

function ReviewList({
  rows,
  onAdd,
  onAddAll,
  cart,
  onEdit,
  onCopy,
}: {
  rows: ReviewedSet[];
  onAdd: (species: string, showdown: string) => void;
  onAddAll: (rows: ReviewedSet[]) => void;
  cart: CartSet[];
  onEdit: (text: string) => void;
  onCopy: (text: string) => Promise<void>;
}) {
  const [onlyReady, setOnlyReady] = useState(false);
  if (!rows.length) return null;
  const inCart = new Set(cart.map((row) => setFingerprint(row.showdown)));
  const ready = rows.filter(
    (row) => !row.problems.length && !inCart.has(setFingerprint(row.showdown)),
  );
  return (
    <>
      <div className="admin-toolbar">
        <p role="status">
          {rows.length} sets: {ready.length} ready to add,{' '}
          {rows.filter((row) => row.problems.length).length} need attention.
        </p>
        <button
          type="button"
          className="admin-btn admin-btn--primary encore-focus-ring"
          disabled={!ready.length}
          onClick={() => onAddAll(ready)}
        >
          Add all ready ({ready.length})
        </button>
        <label className="admin-set-builder__check">
          <input
            type="checkbox"
            checked={onlyReady}
            onChange={(e) => setOnlyReady(e.target.checked)}
          />
          Show only ready to add
        </label>
      </div>
      <ul className="admin-set-builder__cart">
        {rows
          .filter((row) => !onlyReady || ready.includes(row))
          .map((row, index) => (
            <li key={`${row.name ?? row.species}-${index}`} className="admin-set-builder__smogon">
              <strong>{row.name ? `${row.species}: ${row.name}` : row.species}</strong>
              {row.showdown ? <pre>{row.showdown}</pre> : null}
              {row.problems.length ? (
                <ul className="admin-set-builder__problems">
                  {row.problems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              ) : null}
              <button
                type="button"
                className="admin-btn encore-focus-ring"
                disabled={row.problems.length > 0 || inCart.has(setFingerprint(row.showdown))}
                onClick={() => onAdd(row.species, row.showdown)}
              >
                {inCart.has(setFingerprint(row.showdown)) ? 'Already in cart' : 'Add to cart'}
              </button>
              <button
                type="button"
                className="admin-btn encore-focus-ring"
                onClick={() => onEdit(row.showdown)}
              >
                Edit as import
              </button>
              <button
                type="button"
                className="admin-btn encore-focus-ring"
                onClick={() => void onCopy(row.showdown)}
              >
                Copy set
              </button>
            </li>
          ))}
      </ul>
    </>
  );
}

async function loadDex(ruleset: RulesetId) {
  const loaded = await import('@encore/game-summit/admin-legality');
  const data = await loaded.loadAdminLegality(ruleset);
  return {
    data,
    species: loaded.legalSpecies(data),
    items: loaded.legalItems(data),
    customSetProblems: loaded.customSetProblems,
    customSetShowdown: loaded.customSetShowdown,
    reviewImportedSets: loaded.reviewImportedSets,
  };
}
