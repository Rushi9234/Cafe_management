/**
 * Compact, zero-dependency ISO/IEC 18004 QR Code SVG generator.
 * Supports Byte mode, Error Correction Level L, Versions 1..10 (up to 271 UTF-8 bytes).
 */

interface VersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  ecCodewordsPerBlock: number;
  blocks: number[]; // number of data codewords per block
  align: number[]; // alignment pattern centers
}

// ISO/IEC 18004 Table 7 & Table 9 (ECC Level L)
const VERSIONS: VersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 19, ecCodewordsPerBlock: 7, blocks: [19], align: [] },
  { version: 2, size: 25, dataCodewords: 34, ecCodewordsPerBlock: 10, blocks: [34], align: [6, 18] },
  { version: 3, size: 29, dataCodewords: 55, ecCodewordsPerBlock: 15, blocks: [55], align: [6, 22] },
  { version: 4, size: 33, dataCodewords: 80, ecCodewordsPerBlock: 20, blocks: [80], align: [6, 26] },
  { version: 5, size: 37, dataCodewords: 108, ecCodewordsPerBlock: 26, blocks: [108], align: [6, 30] },
  { version: 6, size: 41, dataCodewords: 136, ecCodewordsPerBlock: 18, blocks: [68, 68], align: [6, 34] },
  { version: 7, size: 45, dataCodewords: 156, ecCodewordsPerBlock: 20, blocks: [78, 78], align: [6, 22, 38] },
  { version: 8, size: 49, dataCodewords: 194, ecCodewordsPerBlock: 24, blocks: [97, 97], align: [6, 24, 42] },
  { version: 9, size: 53, dataCodewords: 232, ecCodewordsPerBlock: 30, blocks: [116, 116], align: [6, 26, 46] },
  { version: 10, size: 57, dataCodewords: 274, ecCodewordsPerBlock: 18, blocks: [68, 68, 69, 69], align: [6, 28, 50] },
];

// GF(256) with primitive polynomial 0x11d
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    for (let j = 0; j < ecCount; j++) {
      rem[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return rem;
}

function appendBits(out: number[], value: number, bitCount: number) {
  for (let i = bitCount - 1; i >= 0; i--) {
    out.push((value >>> i) & 1);
  }
}

function buildDataCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const countBits = spec.version <= 9 ? 8 : 16;
  const bits: number[] = [];
  // Byte mode indicator = 0100
  appendBits(bits, 0b0100, 4);
  appendBits(bits, bytes.length, countBits);
  for (const b of bytes) {
    appendBits(bits, b, 8);
  }

  const maxBits = spec.dataCodewords * 8;
  // Terminator (up to 4 zero bits)
  for (let i = 0; i < 4 && bits.length < maxBits; i++) {
    bits.push(0);
  }
  // Pad to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords = new Uint8Array(spec.dataCodewords);
  const count = bits.length / 8;
  for (let i = 0; i < count; i++) {
    let val = 0;
    for (let j = 0; j < 8; j++) {
      val = (val << 1) | bits[i * 8 + j];
    }
    codewords[i] = val;
  }

  const pads = [0xec, 0x11];
  for (let i = count, p = 0; i < spec.dataCodewords; i++, p = (p + 1) % 2) {
    codewords[i] = pads[p];
  }
  return codewords;
}

function interleaveBlocks(data: Uint8Array, spec: VersionSpec): Uint8Array {
  const dataBlocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];
  let offset = 0;
  for (const len of spec.blocks) {
    const block = data.slice(offset, offset + len);
    dataBlocks.push(block);
    eccBlocks.push(rsComputeEcc(block, spec.ecCodewordsPerBlock));
    offset += len;
  }

  const maxDataLen = Math.max(...spec.blocks);
  const result: number[] = [];
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) result.push(block[i]);
    }
  }
  for (let i = 0; i < spec.ecCodewordsPerBlock; i++) {
    for (const ecc of eccBlocks) {
      result.push(ecc[i]);
    }
  }
  return Uint8Array.from(result);
}

function setModule(
  modules: boolean[][],
  isFunc: boolean[][],
  x: number,
  y: number,
  dark: boolean
) {
  modules[y][x] = dark;
  isFunc[y][x] = true;
}

function drawFinder(modules: boolean[][], isFunc: boolean[][], cx: number, cy: number) {
  const size = modules.length;
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      setModule(modules, isFunc, x, y, dist !== 2 && dist !== 4);
    }
  }
}

function drawAlignment(modules: boolean[][], isFunc: boolean[][], cx: number, cy: number) {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      setModule(modules, isFunc, cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }
}

function computeFormatBits(mask: number): number {
  // ECC Level L = 01
  const data = (0b01 << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function computeVersionBits(version: number): number {
  let rem = version;
  for (let i = 0; i < 12; i++) {
    rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  }
  return (version << 12) | rem;
}

function drawFormatInfo(modules: boolean[][], isFunc: boolean[][], mask: number) {
  const size = modules.length;
  const bits = computeFormatBits(mask);
  for (let i = 0; i <= 5; i++) setModule(modules, isFunc, 8, i, ((bits >>> i) & 1) === 1);
  setModule(modules, isFunc, 8, 7, ((bits >>> 6) & 1) === 1);
  setModule(modules, isFunc, 8, 8, ((bits >>> 7) & 1) === 1);
  setModule(modules, isFunc, 7, 8, ((bits >>> 8) & 1) === 1);
  for (let i = 9; i < 15; i++) setModule(modules, isFunc, 14 - i, 8, ((bits >>> i) & 1) === 1);

  for (let i = 0; i < 8; i++) {
    setModule(modules, isFunc, size - 1 - i, 8, ((bits >>> i) & 1) === 1);
  }
  for (let i = 8; i < 15; i++) {
    setModule(modules, isFunc, 8, size - 15 + i, ((bits >>> i) & 1) === 1);
  }
  // Dark module
  setModule(modules, isFunc, 8, size - 8, true);
}

function drawVersionInfo(modules: boolean[][], isFunc: boolean[][], version: number) {
  if (version < 7) return;
  const size = modules.length;
  const bits = computeVersionBits(version);
  for (let i = 0; i < 18; i++) {
    const bit = ((bits >>> i) & 1) === 1;
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    setModule(modules, isFunc, a, b, bit);
    setModule(modules, isFunc, b, a, bit);
  }
}

function maskBit(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0:
      return (x + y) % 2 === 0;
    case 1:
      return y % 2 === 0;
    case 2:
      return x % 3 === 0;
    case 3:
      return (x + y) % 3 === 0;
    case 4:
      return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
    case 5:
      return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6:
      return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    default:
      return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
  }
}

function scorePenalty(modules: boolean[][]): number {
  const n = modules.length;
  let score = 0;
  for (let y = 0; y < n; y++) {
    let run = 1;
    for (let x = 1; x < n; x++) {
      if (modules[y][x] === modules[y][x - 1]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else {
        run = 1;
      }
    }
  }
  for (let x = 0; x < n; x++) {
    let run = 1;
    for (let y = 1; y < n; y++) {
      if (modules[y][x] === modules[y - 1][x]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else {
        run = 1;
      }
    }
  }
  return score;
}

export function encodeQrMatrix(text: string): boolean[][] {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(text);

  const spec = VERSIONS.find((v) => {
    const overheadBytes = v.version <= 9 ? 2 : 3;
    return bytes.length + overheadBytes <= v.dataCodewords;
  });
  if (!spec) {
    throw new Error('QR payload too long for versions 1–10');
  }

  const data = buildDataCodewords(bytes, spec);
  const fullStream = interleaveBlocks(data, spec);
  const size = spec.size;

  const baseModules: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const isFunc: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  // Timing patterns
  for (let i = 0; i < size; i++) {
    setModule(baseModules, isFunc, 6, i, i % 2 === 0);
    setModule(baseModules, isFunc, i, 6, i % 2 === 0);
  }

  // Finder patterns
  drawFinder(baseModules, isFunc, 3, 3);
  drawFinder(baseModules, isFunc, size - 4, 3);
  drawFinder(baseModules, isFunc, 3, size - 4);

  // Alignment patterns
  const aLen = spec.align.length;
  for (let i = 0; i < aLen; i++) {
    for (let j = 0; j < aLen; j++) {
      if (
        (i === 0 && j === 0) ||
        (i === 0 && j === aLen - 1) ||
        (i === aLen - 1 && j === 0)
      ) {
        continue;
      }
      drawAlignment(baseModules, isFunc, spec.align[i], spec.align[j]);
    }
  }

  // Reserve format & version info modules
  drawFormatInfo(baseModules, isFunc, 0);
  drawVersionInfo(baseModules, isFunc, spec.version);

  // Place data bits in zig-zag order
  let bitIdx = 0;
  const totalBits = fullStream.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunc[y][x] && bitIdx < totalBits) {
          const byte = fullStream[bitIdx >>> 3];
          const bit = ((byte >>> (7 - (bitIdx & 7))) & 1) === 1;
          baseModules[y][x] = bit;
          bitIdx++;
        }
      }
    }
  }

  // Evaluate masks 0..7 and pick lowest penalty
  let bestMask = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  let bestMatrix = baseModules;

  for (let m = 0; m < 8; m++) {
    const candidate = baseModules.map((row, y) =>
      row.map((val, x) => (!isFunc[y][x] && maskBit(m, x, y) ? !val : val))
    );
    drawFormatInfo(
      candidate,
      Array.from({ length: size }, () => Array(size).fill(false)),
      m
    );
    const s = scorePenalty(candidate);
    if (s < bestScore) {
      bestScore = s;
      bestMask = m;
      bestMatrix = candidate;
    }
  }

  // Ensure final mask format bits are written cleanly
  drawFormatInfo(
    bestMatrix,
    Array.from({ length: size }, () => Array(size).fill(false)),
    bestMask
  );

  return bestMatrix;
}

export function encodeQrToSvg(text: string, margin = 2): string {
  const matrix = encodeQrMatrix(text);
  const size = matrix.length;
  const total = size + margin * 2;
  const parts: string[] = [];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (matrix[y][x]) {
        parts.push(`M${x + margin},${y + margin}h1v1h-1z`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${parts.join('')}" fill="#111111"/></svg>`;
}
