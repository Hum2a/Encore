import { cyrb53 } from '@encore/engine-core';
import { protocolLines } from './protocol.js';
export function logHash(lines: readonly string[]): number {
  return cyrb53(protocolLines(lines).join('\n'));
}
