import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { SummitDexResponse, SummitDexSetEntry } from '@encore/shared';
import { spriteFor } from '@encore/game-summit';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

export function AdminSummitDex() {
  const [data, setData] = useState<SummitDexResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [poolFilter, setPoolFilter] = useState('');
  const [rulesetFilter, setRulesetFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [selected, setSelected] = useState<SummitDexSetEntry | null>(null);
  const [jumped, setJumped] = useState<string | null>(null);

  useEffect(() => {
    void adminApi
      .summitDex()
      .then(setData)
      .catch((e: Error) => setErr(e.message));
  }, []);

  const rulesets = useMemo(() => {
    if (!data) return [];
    return [...new Set(data.pools.map((p) => p.ruleset))].sort();
  }, [data]);

  const types = useMemo(() => {
    if (!data) return [];
    const set = new Set<string>();
    for (const s of data.sets) for (const t of s.types) set.add(t);
    return [...set].sort();
  }, [data]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return data.sets.filter((s) => {
      if (poolFilter && `${s.poolId}@${s.poolVersion}` !== poolFilter) return false;
      if (rulesetFilter && s.ruleset !== rulesetFilter) return false;
      if (typeFilter && !s.types.includes(typeFilter)) return false;
      if (!needle) return true;
      const hay = [
        s.species,
        s.setId,
        s.ability,
        s.item ?? '',
        s.moves.join(' '),
        s.tags.join(' '),
        s.poolRef,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [data, q, poolFilter, rulesetFilter, typeFilter]);

  if (err) {
    return (
      <AdminPage title="Pokémon">
        <p className="admin-page__error">{err}</p>
      </AdminPage>
    );
  }
  if (!data) {
    return (
      <AdminPage title="Pokémon">
        <p className="admin-shell__muted">Loading frozen pools…</p>
      </AdminPage>
    );
  }

  return (
    <AdminPage title="Pokémon">
      <p className="admin-shell__muted">
        Every set in frozen Summit pools. Browse here, or{' '}
        <Link to="/admin/pokemon/builder">build sets</Link> from the full dex. Publication still
        runs offline via <code>summit:content</code>.
      </p>
      <p>
        <Link
          to="/admin/pokemon/builder"
          className="admin-btn admin-btn--primary encore-focus-ring"
        >
          Build sets
        </Link>
      </p>

      <div className="admin-tile-grid">
        <div className="admin-tile">
          <span className="admin-tile__label">Pools</span>
          <strong className="admin-tile__value">{data.pools.length}</strong>
        </div>
        <div className="admin-tile">
          <span className="admin-tile__label">Sets</span>
          <strong className="admin-tile__value">{data.sets.length}</strong>
        </div>
        <div className="admin-tile">
          <span className="admin-tile__label">Showing</span>
          <strong className="admin-tile__value">{filtered.length}</strong>
        </div>
      </div>

      <form
        className="admin-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          const needle = q.trim().toLowerCase();
          const hit = filtered.find((s) => s.species.toLowerCase().includes(needle)) ?? filtered[0];
          if (!hit) return;
          const key = `${hit.poolRef}:${hit.setId}`;
          setJumped(key);
          document.getElementById(`dex-${key}`)?.scrollIntoView({ block: 'center' });
        }}
      >
        <input
          type="search"
          placeholder="Species name"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search species"
        />
        <button type="submit" className="admin-btn encore-focus-ring">
          Jump to species
        </button>
        <select
          value={poolFilter}
          onChange={(e) => setPoolFilter(e.target.value)}
          aria-label="Pool filter"
        >
          <option value="">All pools</option>
          {data.pools.map((p) => (
            <option key={`${p.id}@${p.version}`} value={`${p.id}@${p.version}`}>
              {p.id}@{p.version} ({p.setCount})
            </option>
          ))}
        </select>
        <select
          value={rulesetFilter}
          onChange={(e) => setRulesetFilter(e.target.value)}
          aria-label="Ruleset filter"
        >
          <option value="">All rulesets</option>
          {rulesets.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Type filter"
        >
          <option value="">All types</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </form>

      {filtered.length === 0 ? (
        <p className="admin-empty">No sets match these filters.</p>
      ) : (
        <ul className="admin-feed">
          {filtered.map((s) => {
            const sprite = spriteFor(
              s.species,
              s.ruleset === 'gen3' ? { style: 'gen3' } : undefined,
            );
            return (
              <li
                key={`${s.poolRef}:${s.setId}`}
                id={`dex-${s.poolRef}:${s.setId}`}
                className={jumped === `${s.poolRef}:${s.setId}` ? 'admin-day-jumped' : undefined}
              >
                <button
                  type="button"
                  className="admin-feed__item admin-feed__item--clickable encore-focus-ring"
                  onClick={() => setSelected(s)}
                >
                  {sprite.ok ? (
                    <img
                      className="admin-feed__avatar"
                      src={sprite.url}
                      alt=""
                      width={sprite.w}
                      height={sprite.h}
                      style={{ imageRendering: 'pixelated', objectFit: 'contain' }}
                    />
                  ) : (
                    <div className="admin-feed__avatar admin-feed__avatar--game" aria-hidden>
                      {s.species.slice(0, 3)}
                    </div>
                  )}
                  <div className="admin-feed__main">
                    <p className="admin-feed__title">{s.species}</p>
                    <p className="admin-feed__meta">
                      <span>{s.types.join(' / ')}</span>
                      <span className="admin-feed__meta-sep" aria-hidden>
                        ·
                      </span>
                      <span>{s.ability}</span>
                      {s.item ? (
                        <>
                          <span className="admin-feed__meta-sep" aria-hidden>
                            ·
                          </span>
                          <span>{s.item}</span>
                        </>
                      ) : null}
                      <span className="admin-feed__meta-sep" aria-hidden>
                        ·
                      </span>
                      <span className="admin-mono">{s.poolRef}</span>
                    </p>
                  </div>
                  <div className="admin-feed__side">
                    <div className="admin-feed__badges">
                      <span className="admin-badge">{s.bst} BST</span>
                      <span className="admin-badge">{s.ruleset}</span>
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selected
        ? createPortal(
            <div
              className="encore-sheet-backdrop"
              role="presentation"
              onClick={() => setSelected(null)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setSelected(null);
              }}
            >
              <div
                className="encore-sheet admin-glyph__sheet"
                role="dialog"
                aria-modal="true"
                aria-labelledby="admin-dex-sheet-title"
                onClick={(e) => e.stopPropagation()}
              >
                <h2 id="admin-dex-sheet-title" className="encore-sheet__title">
                  {selected.species}
                </h2>
                <p className="admin-shell__muted">
                  {selected.poolRef} · set <code>{selected.setId}</code>
                </p>
                <dl className="admin-dl admin-dl--compact">
                  <dt>Types</dt>
                  <dd>{selected.types.join(' / ')}</dd>
                  <dt>Ability</dt>
                  <dd>{selected.ability}</dd>
                  <dt>Item</dt>
                  <dd>{selected.item ?? '-'}</dd>
                  <dt>Nature / Lv</dt>
                  <dd>
                    {selected.nature} / {selected.level}
                  </dd>
                  <dt>BST</dt>
                  <dd>{selected.bst}</dd>
                  <dt>Moves</dt>
                  <dd>{selected.moves.join(', ')}</dd>
                  <dt>Tags</dt>
                  <dd>{selected.tags.length ? selected.tags.join(', ') : '-'}</dd>
                  <dt>Weight</dt>
                  <dd>{selected.weight}</dd>
                  <dt>Challenges</dt>
                  <dd>
                    {selected.challenges.length
                      ? selected.challenges.join(', ')
                      : 'None pin this pool'}
                  </dd>
                </dl>
                <div className="admin-toolbar">
                  <button
                    type="button"
                    className="admin-btn encore-focus-ring"
                    onClick={() => setSelected(null)}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </AdminPage>
  );
}
