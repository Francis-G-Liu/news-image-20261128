// News-image entry for 28 November 2026 (Node 22, standard library only):
// the poster this repository holds (poster.html rendered to entry.png with
// headless Chromium) is copied to /output/entry.png. The program itself
// only copies the finished file, so the grader's two runs write the same
// bytes. It also checks the gate limits itself and refuses to pass an
// image over 1 MiB or larger than 1024 by 1024 pixels.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';

const source = new URL('./entry.png', import.meta.url);
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const target = join(outDir, 'entry.png');

mkdirSync(outDir, { recursive: true });
copyFileSync(source, target);

// Read the PNG's IHDR (or a JPEG's frame header) to check its pixel size.
const fd = openSync(target, 'r');
let head: Buffer;
try {
  const size = fstatSync(fd).size;
  head = Buffer.alloc(Math.min(size, 4096));
  head = head.subarray(0, readSync(fd, head, 0, head.length, 0));
} finally {
  closeSync(fd);
}

const u16 = (at: number): number => (head[at]! << 8) | head[at + 1]!;
const u32 = (at: number): number =>
  ((head[at]! << 24) | (head[at + 1]! << 16) | (head[at + 2]! << 8) | head[at + 3]!) >>> 0;

let width = -1;
let height = -1;
const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
if (head.length >= 24 && pngSig.every((v, i) => head[i] === v)) {
  width = u32(16);
  height = u32(20);
} else if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) {
  let at = 2;
  while (at + 9 <= head.length && head[at] === 0xff) {
    const marker = head[at + 1]!;
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      height = u16(at + 5);
      width = u16(at + 7);
      break;
    }
    at += 2 + u16(at + 2);
  }
}

const bytes = statSync(target).size;
const problems: string[] = [];
if (bytes > 1048576) problems.push(`entry.png is ${bytes} bytes, over the 1 MiB limit`);
if (width < 0 || height < 0) problems.push('entry.png is neither a PNG nor a JPEG whose size can be read');
if (width > 1024 || height > 1024) problems.push(`entry.png is ${width}x${height} pixels, over the 1024x1024 limit`);
if (problems.length > 0) {
  for (const line of problems) console.error(line);
  throw new Error('entry.png fails the gate limits');
}
console.log(`wrote ${target} (${bytes} bytes, ${width}x${height} pixels)`);
