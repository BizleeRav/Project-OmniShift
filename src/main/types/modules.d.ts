declare module 'heic-decode' {
  export interface DecodedHeicImage {
    width: number
    height: number
    data: Uint8ClampedArray
  }

  function decode(options: { buffer: Uint8Array | Buffer }): Promise<DecodedHeicImage>
  export default decode
}

declare module 'libheif-js/wasm-bundle' {
  const libheif: unknown
  export default libheif
}

declare module 'ffprobe-static' {
  const ffprobeStatic: { path: string }
  export default ffprobeStatic
}
