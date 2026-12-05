// The Sunday Ledger — one-page newspaper image for Sunday 6 December 2026.
// Writes /output/entry.png (1024x1024, <= 1 MiB). Node stdlib only, no network.
// All news is embedded below; the renderer (bitmap font + PNG encoder) is
// written fresh for this entry.
import * as fs from "node:fs";
import * as path from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;
const PAPER: RGB = [247, 242, 231];
const INK: RGB = [26, 26, 26];
const RED: RGB = [163, 22, 33];
const BLUE: RGB = [31, 58, 95];
const GREY: RGB = [96, 92, 82];
const LIGHT: RGB = [233, 227, 213];
const SKY: RGB = [178, 205, 224];
const SEA: RGB = [58, 110, 150];

type RGB = [number, number, number];

// ---------------------------------------------------------------- font 5x7
// Each glyph: 7 rows of 5 bits, '#' = ink, '.' = empty.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  b: ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
  c: ["00000", "00000", "01110", "10000", "10000", "10001", "01110"],
  d: ["00001", "00001", "01111", "10001", "10001", "10001", "01111"],
  e: ["00000", "00000", "01110", "10001", "11111", "10000", "01110"],
  f: ["00110", "01001", "01000", "11110", "01000", "01000", "01000"],
  g: ["00000", "01111", "10001", "10001", "01111", "00001", "01110"],
  h: ["10000", "10000", "11110", "10001", "10001", "10001", "10001"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  j: ["00010", "00000", "00110", "00010", "00010", "00010", "01100"],
  k: ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
  l: ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
  m: ["00000", "00000", "11010", "10101", "10101", "10101", "10101"],
  n: ["00000", "00000", "11110", "10001", "10001", "10001", "10001"],
  o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  p: ["00000", "00000", "11110", "10001", "10001", "11110", "10000"],
  q: ["00000", "00000", "01111", "10001", "10001", "01111", "00001"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  s: ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
  t: ["01000", "01000", "11100", "01000", "01000", "01000", "00110"],
  u: ["00000", "00000", "10001", "10001", "10001", "10011", "01101"],
  v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  w: ["00000", "00000", "10001", "10101", "10101", "10101", "01010"],
  x: ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  y: ["00000", "00000", "10001", "10001", "01111", "00001", "01110"],
  z: ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  ";": ["00000", "01100", "00000", "01100", "00100", "01000", "00000"],
  ":": ["00000", "01100", "00000", "00000", "00000", "01100", "01100"],
  "*": ["00000", "10101", "01110", "11111", "01110", "10101", "00000"],
};

// ------------------------------------------------------------- canvas
class Canvas {
  px: Uint8Array;
  constructor() {
    this.px = new Uint8Array(W * H * 3);
    this.fillRect(0, 0, W, H, PAPER);
  }
  set(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    this.px[i] = c[0];
    this.px[i + 1] = c[1];
    this.px[i + 2] = c[2];
  }
  fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(W, Math.ceil(x + w));
    const y1 = Math.min(H, Math.ceil(y + h));
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) this.set(xx, yy, c);
    }
  }
  hline(x: number, y: number, w: number, c: RGB, t = 1): void {
    this.fillRect(x, y, w, t, c);
  }
  vline(x: number, y: number, h: number, c: RGB, t = 1): void {
    this.fillRect(x, y, t, h, c);
  }
  // Bresenham line.
  line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.set(x, y, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }
  circle(cx: number, cy: number, r: number, c: RGB): void {
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        if (x * x + y * y <= r * r) this.set(cx + x, cy + y, c);
      }
    }
  }
  // Filled triangle.
  tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
    const minX = Math.max(0, Math.min(x0, x1, x2));
    const maxX = Math.min(W - 1, Math.max(x0, x1, x2));
    const minY = Math.max(0, Math.min(y0, y1, y2));
    const maxY = Math.min(H - 1, Math.max(y0, y1, y2));
    const d = (x0 - x2) * (y1 - y2) - (y0 - y2) * (x1 - x2);
    if (d === 0) return;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const a = ((x - x2) * (y1 - y2) - (y - y2) * (x1 - x2)) / d;
        const b = ((x - x0) * (y2 - y0) - (y - y0) * (x2 - x0)) / -d;
        const g = 1 - a - b;
        if (a >= 0 && b >= 0 && g >= 0) this.set(x, y, c);
      }
    }
  }
}

// ------------------------------------------------------------- text
function charWidth(scale: number): number {
  return 6 * scale;
}
function textWidth(s: string, scale: number): number {
  return s.length * charWidth(scale) - scale;
}
function drawChar(cv: Canvas, ch: string, x: number, y: number, scale: number, c: RGB): void {
  const g = FONT[ch] || FONT["?"];
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if (g[r][col] === "1") {
        cv.fillRect(x + col * scale, y + r * scale, scale, scale, c);
      }
    }
  }
}
function drawText(cv: Canvas, s: string, x: number, y: number, scale: number, c: RGB): void {
  for (let i = 0; i < s.length; i++) {
    drawChar(cv, s[i], x + i * charWidth(scale), y, scale, c);
  }
}
function drawTextCentered(cv: Canvas, s: string, cx: number, y: number, scale: number, c: RGB): void {
  drawText(cv, s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}
// Greedy word wrap; returns lines that fit maxWidth px.
function wrapText(s: string, scale: number, maxWidth: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur === "" ? w : cur + " " + w;
    if (textWidth(trial, scale) <= maxWidth || cur === "") {
      cur = trial;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}
function drawPara(cv: Canvas, s: string, x: number, y: number, scale: number, maxWidth: number, c: RGB, lineH: number): number {
  const lines = wrapText(s, scale, maxWidth);
  for (let i = 0; i < lines.length; i++) {
    drawText(cv, lines[i], x, y + i * lineH, scale, c);
  }
  return y + lines.length * lineH;
}

// ------------------------------------------------------------- PNG encoder
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(cv: Canvas): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(cv.px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// ------------------------------------------------------------- scenes
// Small flat illustration panels, drawn with the same canvas primitives.
function sceneMine(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.fillRect(x, y, w, h, SKY);
  cv.circle(x + w - 52, y + 30, 20, [240, 200, 90]);
  cv.tri(x, y + h, x + w * 0.34, y + h * 0.32, x + w * 0.62, y + h, [122, 96, 66]);
  cv.tri(x + w * 0.45, y + h, x + w * 0.78, y + h * 0.2, x + w, y + h, [96, 74, 52]);
  // Clouds.
  cv.circle(x + 90, y + 22, 10, [235, 240, 244]);
  cv.circle(x + 106, y + 18, 12, [235, 240, 244]);
  cv.circle(x + w - 190, y + 16, 9, [235, 240, 244]);
  cv.circle(x + w - 176, y + 12, 11, [235, 240, 244]);
  // Road with dashes across the foreground.
  cv.fillRect(x, y + h - 26, w, 26, [72, 58, 42]);
  cv.fillRect(x, y + h - 14, w, 3, [220, 200, 120]);
  for (let i = 0; i < 12; i++) cv.fillRect(x + 20 + i * 78, y + h - 13, 34, 2, [72, 58, 42]);
  // Mine headframe.
  const hx = x + 58;
  const hy = y + h - 26;
  cv.fillRect(hx, hy - 78, 6, 78, INK);
  cv.fillRect(hx + 44, hy - 78, 6, 78, INK);
  cv.line(hx, hy, hx + 22, hy - 78, INK);
  cv.line(hx + 50, hy, hx + 28, hy - 78, INK);
  cv.fillRect(hx - 4, hy - 86, 58, 8, INK);
  cv.circle(hx + 25, hy - 70, 7, RED);
  // Camp buildings.
  cv.fillRect(x + w - 150, hy - 34, 64, 34, [214, 196, 164]);
  cv.tri(x + w - 150, hy - 34, x + w - 118, hy - 52, x + w - 86, hy - 34, [150, 60, 50]);
  cv.fillRect(x + w - 76, hy - 26, 52, 26, [196, 178, 146]);
  cv.tri(x + w - 76, hy - 26, x + w - 50, hy - 40, x + w - 24, hy - 26, [150, 60, 50]);
  // Windows + door.
  cv.fillRect(x + w - 138, hy - 24, 10, 10, INK);
  cv.fillRect(x + w - 116, hy - 24, 10, 10, INK);
  cv.fillRect(x + w - 66, hy - 18, 10, 10, INK);
  cv.fillRect(x + w - 44, hy - 18, 10, 10, INK);
  // Two small workers near the headframe.
  cv.circle(hx + 78, hy - 20, 4, INK);
  cv.fillRect(hx + 75, hy - 16, 6, 14, INK);
  cv.circle(hx + 100, hy - 20, 4, INK);
  cv.fillRect(hx + 97, hy - 16, 6, 14, INK);
  // Fence posts.
  for (let i = 0; i < 9; i++) cv.fillRect(x + 130 + i * 34, hy - 12, 3, 12, INK);
  cv.hline(x + 128, hy - 10, 280, INK, 2);
}
function sceneJet(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.fillRect(x, y, w, h, SKY);
  cv.circle(x + w - 34, y + 16, 13, [240, 200, 90]);
  cv.fillRect(x, y + h * 0.62, w, h * 0.38, SEA);
  cv.fillRect(x, y + h * 0.62, w, 3, [220, 230, 236]);
  for (let i = 0; i < 4; i++) {
    cv.fillRect(x + 20 + i * 110, y + h * 0.72 + (i % 2) * 8, 46, 3, [140, 180, 205]);
  }
  // Clouds + a distant ship on the horizon.
  cv.circle(x + 210, y + 6, 6, [235, 240, 244]);
  cv.circle(x + 222, y + 4, 7, [235, 240, 244]);
  cv.circle(x + 300, y + 8, 5, [235, 240, 244]);
  cv.fillRect(x + 250, y + h * 0.62 - 8, 34, 6, [90, 90, 96]);
  cv.fillRect(x + 262, y + h * 0.62 - 14, 3, 6, [90, 90, 96]);
  // Jet silhouette, bolder: fuselage, nose, tail fin, swept wings.
  const jx = x + 24;
  const jy = y + 6;
  cv.fillRect(jx, jy + 10, 96, 8, INK);
  cv.tri(jx + 96, jy + 8, jx + 126, jy + 14, jx + 96, jy + 20, INK);
  cv.tri(jx + 4, jy + 10, jx + 20, jy - 2, jx + 24, jy + 10, INK);
  cv.tri(jx + 44, jy + 10, jx + 72, jy + 28, jx + 82, jy + 10, INK);
  cv.tri(jx + 44, jy + 10, jx + 72, jy, jx + 82, jy + 10, INK);
  // Smoke trail.
  cv.circle(jx + 4, jy + 14, 5, GREY);
  cv.circle(jx - 8, jy + 16, 7, GREY);
  // Drone boat.
  const bx = x + w - 130;
  const by = y + h - 22;
  cv.fillRect(bx, by, 66, 9, [210, 60, 50]);
  cv.fillRect(bx + 28, by - 12, 4, 12, INK);
  cv.circle(bx + 30, by - 14, 3, INK);
}
function sceneWhiteHouse(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.fillRect(x, y, w, h, SKY);
  cv.circle(x + 30, y + 12, 10, [240, 200, 90]);
  cv.fillRect(x, y + h - 6, w, 6, [86, 130, 80]);
  // Building, sized to fit the panel.
  const bx = x + w / 2 - 78;
  const by = y + h - 6;
  cv.fillRect(bx, by - 24, 156, 24, [238, 232, 220]);
  cv.tri(bx - 6, by - 24, bx + 78, by - 34, bx + 162, by - 24, [200, 60, 55]);
  for (let i = 0; i < 5; i++) cv.fillRect(bx + 12 + i * 30, by - 22, 6, 22, [190, 182, 166]);
  cv.fillRect(bx + 70, by - 14, 16, 14, INK);
  // Tree flanking the building (left only; the flag flies on the right).
  cv.fillRect(bx - 26, by - 14, 4, 14, [96, 70, 40]);
  cv.circle(bx - 24, by - 20, 9, [52, 110, 70]);
  // Windows.
  cv.fillRect(bx + 26, by - 18, 8, 8, INK);
  cv.fillRect(bx + 120, by - 18, 8, 8, INK);
  cv.vline(bx + 170, by - 34, 16, INK, 2);
  cv.fillRect(bx + 172, by - 34, 24, 12, RED);
  cv.fillRect(bx + 172, by - 30, 24, 2, [240, 240, 240]);
  cv.fillRect(bx + 172, by - 25, 24, 2, [240, 240, 240]);
  cv.fillRect(bx + 172, by - 34, 10, 6, BLUE);
}
function sceneTunnel(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.fillRect(x, y, w, h, [58, 66, 74]);
  // Hills.
  cv.tri(x, y + h, x + w * 0.3, y + 8, x + w * 0.6, y + h, [52, 88, 62]);
  cv.tri(x + w * 0.55, y + h, x + w * 0.85, y + 4, x + w, y + h, [44, 76, 54]);
  // Tunnel mouth, sized to fit the panel.
  const tx = x + w / 2;
  cv.fillRect(tx - 62, y + h - 30, 124, 30, [30, 30, 32]);
  cv.tri(tx - 62, y + h - 30, tx, y + h - 40, tx + 62, y + h - 30, [30, 30, 32]);
  cv.fillRect(tx - 62, y + h - 30, 124, 4, [200, 200, 200]);
  // Fire glow + smoke, kept inside the panel.
  cv.circle(tx, y + h - 22, 10, [240, 120, 40]);
  cv.circle(tx, y + h - 26, 6, [250, 200, 80]);
  cv.circle(tx - 34, y + h - 26, 6, GREY);
  cv.circle(tx - 14, y + h - 30, 7, [150, 148, 142]);
  cv.circle(tx + 12, y + h - 26, 5, GREY);
  // Pine trees on the hills + a warning sign by the road.
  cv.tri(x + 26, y + h - 8, x + 34, y + h - 26, x + 42, y + h - 8, [30, 90, 55]);
  cv.tri(x + 46, y + h - 8, x + 54, y + h - 24, x + 62, y + h - 8, [30, 90, 55]);
  cv.tri(x + w - 52, y + h - 8, x + w - 44, y + h - 24, x + w - 36, y + h - 8, [30, 90, 55]);
  cv.fillRect(tx + 78, y + h - 22, 3, 14, INK);
  cv.tri(tx + 70, y + h - 22, tx + 88, y + h - 22, tx + 79, y + h - 32, [240, 180, 40]);
  // Road.
  cv.fillRect(x, y + h - 8, w, 8, [40, 40, 42]);
  cv.fillRect(x + w / 2 - 40, y + h - 6, 80, 3, [230, 200, 60]);
  cv.fillRect(x + w / 2 - 40, y + h - 6, 80, 3, [230, 200, 60]);
}
function sceneArtefacts(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.fillRect(x, y, w, h, [214, 196, 164]);
  cv.fillRect(x, y + h - 16, w, 16, [150, 118, 84]);
  // Pedestal + small amphora, sized to fit the panel.
  const px = x + w / 2;
  const py = y + h - 16;
  cv.fillRect(px - 26, py - 6, 52, 6, [120, 96, 70]);
  cv.circle(px, py - 15, 9, [168, 120, 78]);
  cv.fillRect(px - 9, py - 24, 18, 10, [168, 120, 78]);
  cv.fillRect(px - 13, py - 24, 26, 3, [140, 98, 60]);
  // Second smaller pot + a broken column (ruin) on the left.
  cv.circle(px + 58, py - 10, 7, [150, 108, 70]);
  cv.fillRect(px + 52, py - 16, 12, 7, [150, 108, 70]);
  cv.fillRect(x + 96, py - 22, 10, 22, [200, 190, 170]);
  cv.fillRect(x + 92, py - 24, 18, 3, [200, 190, 170]);
  cv.circle(x + 52, py - 3, 4, [140, 132, 118]);
  cv.circle(x + w - 40, py - 4, 7, [120, 112, 100]);
  cv.circle(x + w - 60, py - 3, 4, [140, 132, 118]);
  // Sun.
  cv.circle(x + w - 30, y + 12, 10, [240, 200, 90]);
}

// ------------------------------------------------------------- stories
// All stories verified against real reporting (BBC, CNN, AP, The Guardian)
// for the weekend of 5-6 December 2026; each card names its source and the
// page date, Sunday 6 December 2026.
interface Story {
  kicker: string;
  headline: string;
  body: string;
  source: string;
  scene: (cv: Canvas, x: number, y: number, w: number, h: number) => void;
}
const LEAD: Story = {
  kicker: "LEAD STORY - PAKISTAN",
  headline: "Eight killed, dozens held hostage at Pakistan mine",
  body: "Gunmen stormed the Reko Diq copper and gold mine camp in Balochistan on Saturday, killing eight people, including three foreigners, and taking dozens hostage. Security forces have launched an operation to free the captives. The separatist Balochistan Liberation Front claimed the attack.",
  source: "Source: BBC - 6 December 2026",
  scene: sceneMine,
};
const SMALL: Story[] = [
  {
    kicker: "THE GULF",
    headline: "US jet down in Gulf as blame row grows",
    body: "A US F-16 went down near the Strait of Hormuz on Friday. Its pilot was rescued by a drone boat. Washington suspects a missile; Iran blames friendly fire.",
    source: "Source: CNN - 6 December 2026",
    scene: sceneJet,
  },
  {
    kicker: "NEW YORK",
    headline: "Mangione asks judge for 25-year maximum",
    body: "Luigi Mangione, who admitted killing UnitedHealthcare chief Brian Thompson, has asked a US judge for no more than 25 years in prison. Prosecutors are seeking life.",
    source: "Source: The Guardian - 6 December 2026",
    scene: sceneWhiteHouse,
  },
  {
    kicker: "CHINA",
    headline: "26 killed in China tunnel fire",
    body: "Twenty-six people died after a lorry caught fire in the Jikeng Tunnel in Fujian late on Friday, trapping a bus in smoke. The driver was detained.",
    source: "Source: BBC - 6 December 2026",
    scene: sceneTunnel,
  },
  {
    kicker: "CULTURE",
    headline: "Greece recovers 8,000 artefacts lost since 1941",
    body: "Germany returned 8,000 prehistoric finds taken from the Seidi Cave during the Nazi occupation. Thought lost for decades, they were found in a museum store.",
    source: "Source: The Guardian - 6 December 2026",
    scene: sceneArtefacts,
  },
];

// ------------------------------------------------------------- layout
function rule(cv: Canvas, x: number, y: number, w: number, t: number, c: RGB): void {
  cv.fillRect(x, y, w, t, c);
}
function drawCard(cv: Canvas, s: Story, x: number, y: number, w: number, h: number): void {
  cv.fillRect(x, y, w, h, [255, 253, 247]);
  cv.fillRect(x, y, w, 3, RED);
  const pad = 12;
  let cy = y + 10;
  // Scene band.
  const sh = 40;
  s.scene(cv, x + pad, cy, w - pad * 2, sh);
  cy += sh + 8;
  drawText(cv, s.kicker, x + pad, cy, 2, RED);
  cy += 20;
  cy = drawPara(cv, s.headline, x + pad, cy, 3, w - pad * 2, INK, 24);
  cy += 4;
  cy = drawPara(cv, s.body, x + pad, cy, 2, w - pad * 2, [40, 40, 40], 18);
  cy += 6;
  drawText(cv, s.source, x + pad, cy, 2, GREY);
}

function buildPage(): Buffer {
  const cv = new Canvas();
  const MX = 28; // margin
  const CW = W - MX * 2; // 968
  let y = 24;

  // Masthead.
  drawTextCentered(cv, "THE SUNDAY LEDGER", W / 2, y, 6, INK);
  y += 48;
  rule(cv, MX, y, CW, 3, INK);
  y += 8;
  drawText(cv, "SUNDAY 6 DECEMBER 2026", MX, y, 2, INK);
  drawTextCentered(cv, "WORLD EDITION", W / 2, y, 2, INK);
  const right = "ALL STORIES SOURCED";
  drawText(cv, right, MX + CW - textWidth(right, 2), y, 2, INK);
  y += 18;
  rule(cv, MX, y, CW, 3, INK);
  y += 14;

  // Lead story.
  drawText(cv, LEAD.kicker, MX, y, 2, RED);
  y += 22;
  y = drawPara(cv, LEAD.headline, MX, y, 4, CW, INK, 34);
  y += 10;
  const leadImgW = 470;
  const leadImgH = 150;
  LEAD.scene(cv, MX, y, leadImgW, leadImgH);
  const bodyX = MX + leadImgW + 20;
  const bodyW = CW - leadImgW - 20;
  const bodyEnd = drawPara(cv, LEAD.body, bodyX, y, 2, bodyW, [40, 40, 40], 19);
  const leadBottom = Math.max(y + leadImgH, bodyEnd);
  drawText(cv, LEAD.source, bodyX, leadBottom + 2, 2, GREY);
  y = leadBottom + 2 + 16 + 12;
  rule(cv, MX, y, CW, 2, INK);
  y += 10;

  // Small stories: 2 x 2 grid.
  const gap = 16;
  const cardW = Math.floor((CW - gap) / 2);
  const cardH = 252;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const s = SMALL[r * 2 + c];
      drawCard(cv, s, MX + c * (cardW + gap), y + r * (cardH + gap), cardW, cardH);
    }
  }
  y += 2 * cardH + gap + 12;
  rule(cv, MX, y, CW, 2, INK);
  y += 10;

  // Also today strip + footer.
  drawText(cv, "ALSO TODAY", MX, y, 2, RED);
  y += 20;
  drawText(
    cv,
    "F1 finale in Abu Dhabi - Tottenham v Arsenal, 16:30 GMT.",
    MX, y, 2, INK,
  );
  y += 22;
  rule(cv, MX, y, CW, 1, GREY);
  y += 8;
  drawText(cv, "THE SUNDAY LEDGER - Every story names its source and date.", MX, y, 2, GREY);
  return encodePNG(cv);
}

function main(): void {
  const out = process.argv[2] || "/output/entry.png";
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const png = buildPage();
  fs.writeFileSync(out, png);
  console.log(`wrote ${out} (${png.length} bytes)`);
}

main();
