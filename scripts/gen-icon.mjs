import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const W = 256;
const H = 256;
const raw = Buffer.alloc((W * 4 + 1) * H);

for (let y = 0; y < H; y++) {
  const rowStart = y * (W * 4 + 1);
  raw[rowStart] = 0;
  for (let x = 0; x < W; x++) {
    const px = rowStart + 1 + x * 4;
    const dx = x - W / 2;
    const dy = y - H / 2;
    const r = Math.hypot(dx, dy);

    // Latar gelap kecerunan biru-slate
    let R = 18, G = 24, B = 38, A = 255;

    // Sudut bulat
    const corner = 38;
    const cx = Math.max(corner - x, 0, x - (W - 1 - corner));
    const cy = Math.max(corner - y, 0, y - (H - 1 - corner));
    if (Math.hypot(cx, cy) > corner) {
      A = 0;
    } else {
      // Bingkai luar cyan
      if (x < 10 || x >= W - 10 || y < 10 || y >= H - 10) {
        R = 14; G = 165; B = 233;
      }
      // Grid halus
      if (x % 32 === 0 || y % 32 === 0) {
        R = Math.min(255, R + 16);
        G = Math.min(255, G + 22);
        B = Math.min(255, B + 34);
      }
      // Bulatan CAD + Crosshair
      if (Math.abs(r - 78) < 4) { R = 56; G = 189; B = 248; }
      if (Math.abs(dx) < 3 && Math.abs(dy) < 102) { R = 248; G = 250; B = 252; }
      if (Math.abs(dy) < 3 && Math.abs(dx) < 102) { R = 248; G = 250; B = 252; }
      // Pickbox tengah
      if (Math.abs(dx) < 16 && Math.abs(dy) < 16 && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) {
        R = 34; G = 197; B = 94;
      }
      // 3 lampu isyarat (Merah, Kuning, Hijau) di kanan atas bulatan
      if (Math.hypot(x - 188, y - 58) < 11) { R = 239; G = 68; B = 68; }
      if (Math.hypot(x - 188, y - 84) < 11) { R = 250; G = 204; B = 21; }
      if (Math.hypot(x - 188, y - 110) < 11) { R = 34; G = 197; B = 94; }
    }

    raw[px] = R;
    raw[px + 1] = G;
    raw[px + 2] = B;
    raw[px + 3] = A;
  }
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

const idat = zlib.deflateSync(raw, { level: 9 });
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', idat),
  chunk('IEND', Buffer.alloc(0))
]);

fs.mkdirSync(path.resolve('build'), { recursive: true });
fs.writeFileSync(path.resolve('build/icon.png'), png);
console.log('Generated build/icon.png (256x256)');
