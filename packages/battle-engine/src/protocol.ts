export type ProtocolAudience = 'omniscient' | 'public' | 'p1' | 'p2';
export type ProtocolEvent =
  | { kind: 'move'; actor: string; move: string; target: string; extra: string[] }
  | { kind: 'switch' | 'drag'; actor: string; details: string; condition: string; extra: string[] }
  | { kind: '-damage' | '-heal'; actor: string; condition: string; extra: string[] }
  | { kind: 'faint'; actor: string }
  | { kind: 'turn'; turn: number }
  | { kind: 'win'; name: string }
  | { kind: 'tie' }
  | { kind: 'other'; command: string; args: string[] };
/** Split blocks have a private line followed by a public line, even if one is empty. */
export function protocolLines(
  lines: readonly string[],
  audience: ProtocolAudience = 'omniscient',
): string[] {
  const result: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i]!;
    if (line.startsWith('|split|')) {
      if (i + 2 >= lines.length) throw new Error('Incomplete protocol split block');
      const side = line.slice(7);
      line = lines[i + (audience === 'omniscient' || audience === side ? 1 : 2)]!;
      i += 2;
    }
    if (line.startsWith('|t:|')) continue;
    if (line) result.push(line);
  }
  return result;
}
export function parseProtocol(
  lines: readonly string[],
  audience: ProtocolAudience = 'omniscient',
): ProtocolEvent[] {
  return protocolLines(lines, audience).map((line): ProtocolEvent => {
    const [command = '', ...args] = line.startsWith('|') ? line.slice(1).split('|') : ['', line];
    const [actor = '', second = '', third = '', ...extra] = args;
    switch (command) {
      case 'move':
        return { kind: 'move', actor, move: second, target: third, extra };
      case 'switch':
      case 'drag':
        return { kind: command, actor, details: second, condition: third, extra };
      case '-damage':
      case '-heal':
        return { kind: command, actor, condition: second, extra: args.slice(2) };
      case 'faint':
        return { kind: 'faint', actor };
      case 'turn':
        return { kind: 'turn', turn: Number(actor) };
      case 'win':
        return { kind: 'win', name: actor };
      case 'tie':
        return { kind: 'tie' };
      default:
        return { kind: 'other', command, args };
    }
  });
}
