import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function writeLibraryRoot(manifest, bytes, output) {
  const hash = (bytes) => createHash('sha256').update(bytes).digest();
  let roots = manifest.species.map((entry, index) =>
    hash(
      Buffer.concat([
        Buffer.from([2]),
        Buffer.from(JSON.stringify([index, entry.count, entry.root])),
      ]),
    ),
  );
  while (roots.length > 1) {
    const next = [];
    for (let i = 0; i < roots.length; i += 2)
      next.push(hash(Buffer.concat([Buffer.from([1]), roots[i], roots[i + 1]])));
    roots = next;
  }
  const metadata = { ...manifest };
  delete metadata.species;
  delete metadata.search;
  const root = {
    ...metadata,
    root: roots[0].toString('hex'),
    indexSha256: hash(bytes).toString('hex'),
  };
  await writeFile(resolve(output), `${JSON.stringify(root, null, 2)}\n`, { flag: 'wx' });
  return root;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const input = process.argv.find((arg) => arg.startsWith('--manifest='))?.slice(11);
  const output = process.argv.find((arg) => arg.startsWith('--output='))?.slice(9);
  if (!input || !output)
    throw new Error('Specify --manifest=<full manifest> --output=<NEW root file>');
  const bytes = await readFile(resolve(input));
  const root = await writeLibraryRoot(JSON.parse(bytes), bytes, output);
  console.log(`Wrote compact library root for ${root.speciesCount} species`);
}
