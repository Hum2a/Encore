import { useId, useState } from 'react';
import {
  STACK_NODES,
  TECHNOLOGIES,
  getStackNode,
  searchTechnologies,
  stackPathLabel,
} from '@encore/game-stack';

function ReferenceBranch({ id }: { id: string }) {
  const node = getStackNode(id);
  const children = STACK_NODES.filter((child) => child.parentId === id);
  const label = (
    <>
      {node.name}{' '}
      <small>{node.kind === 'group' ? 'Branch' : `${node.kind} / ${node.difficulty}`}</small>
    </>
  );
  return (
    <li>
      {children.length ? (
        <details>
          <summary className="encore-focus-ring">{label}</summary>
          {node.url && (
            <a className="encore-focus-ring" href={node.url} target="_blank" rel="noreferrer">
              Official reference for {node.name}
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
export function StackReference() {
  const [query, setQuery] = useState('');
  const id = useId();
  const results = searchTechnologies(query, TECHNOLOGIES.length);
  return (
    <details className="stack-reference">
      <summary className="encore-focus-ring">
        Explore the reference tree ({TECHNOLOGIES.length} technologies)
      </summary>
      <p>
        Each technology has one fixed home in Encore&apos;s curated ecosystem map. Many support
        other languages too. A branch can be the answer itself. Easy uses familiar names; medium and
        hard use increasingly specialist targets.
      </p>
      <label htmlFor={id}>Search all technologies</label>
      <input
        id={id}
        className="encore-focus-ring"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Name or alias"
      />
      {query.trim() ? (
        <ul className="stack-reference__results">
          {results.map((item) => (
            <li key={item.id}>
              <a className="encore-focus-ring" href={item.url} target="_blank" rel="noreferrer">
                {item.name}
              </a>{' '}
              <small>
                {item.kind} / {item.difficulty}
              </small>
              <p>{stackPathLabel(item.id)}</p>
            </li>
          ))}
          {!results.length && <li>No matching technology in this edition.</li>}
        </ul>
      ) : (
        <ul className="stack-reference__tree">
          <ReferenceBranch id="software" />
        </ul>
      )}
    </details>
  );
}
