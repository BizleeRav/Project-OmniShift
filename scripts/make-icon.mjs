import fs from 'fs'
import path from 'path'
import sharp from 'sharp'

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#172030"/>
      <stop offset="100%" stop-color="#0B0D11"/>
    </linearGradient>
    <linearGradient id="acc" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#60A5FA"/>
      <stop offset="100%" stop-color="#2563EB"/>
    </linearGradient>
  </defs>
  <rect x="24" y="24" width="464" height="464" rx="104" fill="url(#bg)" stroke="#2E3B52" stroke-width="10"/>
  <path d="M156 196 L256 138 L356 196 L256 254 Z" fill="url(#acc)"/>
  <path d="M156 260 L256 318 L356 260" fill="none" stroke="#93C5FD" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M156 322 L256 380 L356 322" fill="none" stroke="#3B82F6" stroke-width="26" stroke-linecap="round" stroke-linejoin="round" opacity="0.75"/>
</svg>`

const outDir = path.resolve('resources')
fs.mkdirSync(outDir, { recursive: true })
await sharp(Buffer.from(svg)).resize(512, 512).png().toFile(path.join(outDir, 'icon.png'))
console.log('Generated resources/icon.png')

