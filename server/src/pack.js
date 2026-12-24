// Gravação do estado da carreira online sem montar o texto inteiro na memória da sala (limite de 128 MB).
export const gz = async text => new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
// O mesmo texto de JSON.stringify(value), em pedaços: os níveis de cima (o estado, os clubes, os resultados) são
// percorridos aqui e cada item vira texto sozinho. Assim o save de uma temporada longa (dezenas de MB) nunca existe
// inteiro como uma string na memória da sala.
export function* jsonChunks(value, depth = 2) {
  const skip = v => v === undefined || typeof v === 'function' || typeof v === 'symbol';
  if (depth <= 0 || !value || typeof value !== 'object' || typeof value.toJSON === 'function') { yield JSON.stringify(value); return; }
  if (Array.isArray(value)) {
    yield '[';
    for (let i = 0; i < value.length; i++) { if (i) yield ','; const v = value[i]; if (skip(v)) yield 'null'; else yield* jsonChunks(v, depth - 1); }
    yield ']';
    return;
  }
  yield '{';
  let first = true;
  for (const key of Object.keys(value)) {
    const v = value[key];
    if (skip(v)) continue;
    yield (first ? '' : ',') + JSON.stringify(key) + ':';
    first = false;
    yield* jsonChunks(v, depth - 1);
  }
  yield '}';
}
// Compacta e calcula o SHA-256 do texto do estado sem montar o texto inteiro (Workers: DigestStream). Fora do Workers
// (testes em Node) faz do jeito antigo, com o mesmo resultado.
export async function packState(value) {
  const encoder = new TextEncoder();
  if (typeof crypto.DigestStream !== 'function') {
    const text = [...jsonChunks(value)].join('');
    const [packed, digest] = await Promise.all([gz(text), crypto.subtle.digest('SHA-256', encoder.encode(text))]);
    return { packed, sha: [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('') };
  }
  const zip = new CompressionStream('gzip'), out = new Response(zip.readable).arrayBuffer();
  const hash = new crypto.DigestStream('SHA-256'), zw = zip.writable.getWriter(), hw = hash.getWriter();
  let buffer = '';
  const flush = async () => { if (!buffer) return; const bytes = encoder.encode(buffer); buffer = ''; await Promise.all([zw.write(bytes), hw.write(bytes)]); };
  for (const chunk of jsonChunks(value)) { buffer += chunk; if (buffer.length >= 65536) await flush(); }
  await flush();
  await Promise.all([zw.close(), hw.close()]);
  const [packed, digest] = await Promise.all([out, hash.digest]);
  return { packed: new Uint8Array(packed), sha: [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('') };
}
