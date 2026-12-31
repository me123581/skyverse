// Reads models packed with Draco, with the decoder served beside the game.
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import wrapper from 'three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url'
import wasm from 'three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url'

export function unpacker() {
  const draco = new DRACOLoader(), load = draco._loadLibrary
  draco.setDecoderPath('').setWorkerLimit(2)
  // The loader asks by plain names; the build gives the files its own.
  draco._loadLibrary = function(name,type) { return load.call(this,new URL(/wasm$/.test(name) ? wasm : wrapper,location.href).href,type) }
  return draco
}
