/** Applied only to simulator modules, never content validation tools. */
export function simulatorStub(id: string): string | undefined {
  const path = id.replace(/\\/g, '/').split('?')[0]!;
  if (!path.includes('/@pkmn/sim/build/esm/data/')) return undefined;
  if (/\/learnsets\.mjs$/.test(path)) {
    return 'export const Learnsets = new Proxy(Object.create(null), { get(target, key) { if (typeof key !== "string") return undefined; return target[key] ?? {learnset: {}}; } });';
  }
  if (/\/legality\.mjs$/.test(path)) return 'export const Legality = {};';
  const text = path.match(/\/data\/text\/([a-z-]+)\.mjs$/);
  if (text) {
    const name = text[1]!
      .split('-')
      .map((part) => part[0]!.toUpperCase() + part.slice(1))
      .join('');
    return `export const ${name}Text = {};`;
  }
  return undefined;
}
