import { useState } from 'react';
import { logLineKind, logLineVisible, turnPlainText, type LogFilter } from './qol-wave.js';

export function BattleLogList({
  groups,
  listRef,
  names,
}: {
  groups: Array<[number, string[]]>;
  listRef?: { current: HTMLOListElement | null };
  names: readonly string[];
}) {
  const [filter, setFilter] = useState<LogFilter>('all');
  const [copied, setCopied] = useState<number | null>(null);
  const copyTurn = async (turn: number, lines: string[]) => {
    const text = turnPlainText(turn, lines);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(turn);
    } catch {
      setCopied(null);
    }
  };
  return (
    <div className="summit-log-tools">
      <div className="summit-log-tools__filters" role="group" aria-label="Filter the log">
        {(
          [
            ['all', 'All'],
            ['ko', 'KOs'],
            ['switch', 'Switches'],
            ['crit', 'Crits'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className="summit-button summit-button--quiet encore-focus-ring"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <ol className="summit-log__turns" ref={listRef}>
        {groups.map(([turn, lines]) => {
          const shown = lines.filter((line) => logLineVisible(line, filter));
          if (!shown.length) return null;
          return (
            <li key={turn}>
              <span className="summit-log__turn">{turn === 0 ? 'Start' : `Turn ${turn}`}</span>
              <button
                type="button"
                className="summit-link-button encore-focus-ring"
                onClick={() => void copyTurn(turn, lines)}
              >
                {copied === turn ? 'Copied' : 'Copy turn'}
              </button>
              <ul>
                {shown.map((line, i) => {
                  const ko =
                    logLineKind(line) === 'ko'
                      ? names.find((name) => line.toLowerCase().includes(name.toLowerCase()))
                      : undefined;
                  return (
                    <li key={i} {...(ko ? { 'data-ko': ko } : {})}>
                      {line}
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
