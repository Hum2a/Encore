function asBlobPart(input: Uint8Array): BlobPart {
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  return copy as unknown as BlobPart;
}

/** Gzip compress bytes (Workers / browser CompressionStream, Node zlib fallback). */
export async function gzipBytes(input: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream !== 'undefined') {
    const stream = new Blob([asBlobPart(input)])
      .stream()
      .pipeThrough(new CompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  const { gzipSync } = await import('node:zlib');
  return new Uint8Array(gzipSync(input));
}

/** Gunzip bytes. */
export async function gunzipBytes(input: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'undefined') {
    const stream = new Blob([asBlobPart(input)])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  const { gunzipSync } = await import('node:zlib');
  return new Uint8Array(gunzipSync(input));
}

export function utf8Encode(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

export function utf8Decode(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}
