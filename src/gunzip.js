// A gzipped file's bytes. Safari before 16.4 cannot unpack one by itself.
import { gunzipSync } from 'three/addons/libs/fflate.module.js'

export async function gunzip(response) {
  if (typeof DecompressionStream === 'function') return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const out = gunzipSync(new Uint8Array(await response.arrayBuffer()))
  return out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength)
}
