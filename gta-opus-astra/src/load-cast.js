// The live models are premeshed. The sculptor remains available for full-detail captures.
const types = { pos: Float32Array, nor: Float32Array, uv: Float32Array, si: Uint16Array, sw: Float32Array, idx: Uint32Array };
export async function loadCast(name, spec) {
  const response = await fetch(new URL('../assets/cast/' + name + '.bin.gz', import.meta.url));
  if (!response.ok) throw Error('Missing cast asset: ' + name);
  const buffer = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const offset = 4 + new DataView(buffer).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, offset - 4)));
  if (JSON.stringify(header.spec) !== JSON.stringify(spec)) throw Error('Rebuild cast asset: ' + name);
  for (const attributes of Object.values(header.regions)) {
    for (const [key, [start, length]] of Object.entries(attributes)) {
      attributes[key] = new types[key](buffer, offset + start, length);
    }
  }
  return header;
}
