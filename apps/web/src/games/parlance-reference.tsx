import { useId, useState } from 'react';
import {
  PARLANCE_NODES,
  LANGUAGES,
  getParlanceNode,
  searchLanguages,
  parlancePathLabel,
} from '@encore/game-parlance';

function ReferenceBranch({ id }: { id: string }) {
  const node = getParlanceNode(id);
  const children = PARLANCE_NODES.filter((child) => child.parentId === id);
  const label = (
    <>
      {node.name}{' '}
      <small>
        {node.kind === 'group'
          ? node.parentId === 'world-languages'
            ? 'Family'
            : 'Branch'
          : `${node.isolate ? 'Isolate' : 'Language'} / ${node.difficulty}`}
      </small>
    </>
  );
  return (
    <li>
      {children.length ? (
        <details>
          <summary className="encore-focus-ring">{label}</summary>
          {node.url && (
            <a className="encore-focus-ring" href={node.url} target="_blank" rel="noreferrer">
              Glottolog reference for {node.name}
            </a>
          )}
          <ul>
            {children.map((child) => (
              <ReferenceBranch key={child.id} id={child.id} />
            ))}
          </ul>
        </details>
      ) : (
        <a className="encore-focus-ring" href={node.url} target="_blank" rel="noreferrer">
          {label}
        </a>
      )}
    </li>
  );
}
export function ParlanceReference() {
  const [query, setQuery] = useState('');
  const id = useId();
  const results = searchLanguages(query, LANGUAGES.length);
  return (
    <details className="parlance-reference">
      <summary className="encore-focus-ring">
        Explore the reference tree ({LANGUAGES.length} languages)
      </summary>
      <p>
        This edition covers 238 spoken languages and their documented families. Intermediate steps
        with only one selected branch are compressed. World languages is a navigation root, not a
        claim of common ancestry. Isolates stand independently. Hints reveal a branch or isolate
        status and count in your result. Difficulty changes the answer pool; every language stays
        available as a guess. Languages and dialects follow this pinned edition, rather than
        national borders, scripts or speaker counts.
      </p>
      <p>
        Adapted from <a href="https://glottolog.org">Glottolog 5.2</a>, Hammarström, Forkel,
        Haspelmath and Bank (2025),{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Names, target
        selection and compressed display are Encore adaptations. Contact languages, constructed
        languages and sign languages are outside this first edition.
      </p>
      <label htmlFor={id}>Search all languages</label>
      <input
        id={id}
        className="encore-focus-ring"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        dir="auto"
        placeholder="Name, native name or ISO code"
      />
      {query.trim() ? (
        <ul className="parlance-reference__results">
          {results.map((item) => (
            <li key={item.id}>
              <a className="encore-focus-ring" href={item.url} target="_blank" rel="noreferrer">
                {item.name}
              </a>{' '}
              <small>
                {item.kind} / {item.difficulty}
              </small>
              <p>{parlancePathLabel(item.id)}</p>
            </li>
          ))}
          {!results.length && <li>No matching language in this edition.</li>}
        </ul>
      ) : (
        <ul className="parlance-reference__tree">
          <ReferenceBranch id="world-languages" />
        </ul>
      )}
    </details>
  );
}
