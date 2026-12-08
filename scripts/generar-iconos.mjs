// Genera public/icon-192.png e icon-512.png (fondo índigo #4F46E5 con una "E" blanca). Sin dependencias.
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (const b of buf) {
    c = (crc ^ b) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(tipo, datos) {
  const len = Buffer.alloc(4); len.writeUInt32BE(datos.length);
  const cuerpo = Buffer.concat([Buffer.from(tipo), datos]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(cuerpo));
  return Buffer.concat([len, cuerpo, crc]);
}
function png(n) {
  // La "E" ocupa el 50% central (zona segura para maskable).
  const x0 = Math.round(n * 0.3), x1 = Math.round(n * 0.7);
  const y0 = Math.round(n * 0.27), y1 = Math.round(n * 0.73);
  const t = Math.round(n * 0.08);
  const ym = Math.round((y0 + y1) / 2);
  const blanco = (x, y) =>
    x >= x0 && x < x1 && y >= y0 && y < y1 &&
    (x < x0 + t || y < y0 + t || y >= y1 - t || (y >= ym - t / 2 && y < ym + t / 2));
  const raw = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    raw[y * (n * 3 + 1)] = 0;
    for (let x = 0; x < n; x++) {
      const o = y * (n * 3 + 1) + 1 + x * 3;
      const c = blanco(x, y) ? [255, 255, 255] : [0x4f, 0x46, 0xe5];
      raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(n, 0); ihdr.writeUInt32BE(n, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
  ]);
}
for (const n of [192, 512]) writeFileSync(new URL(`../public/icon-${n}.png`, import.meta.url), png(n));
