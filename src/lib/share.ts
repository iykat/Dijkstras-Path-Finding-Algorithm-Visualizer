import {ALGORITHMS} from './algorithms';
import type {AlgorithmId, Grid} from './types';

/*
 * A board is shared entirely through the URL hash, so no server is needed:
 *   #a=<algorithm>&g=<base64url(version, rows, cols, start, end, cells)>
 * Cells are packed four to a byte (2 bits each).
 */

const VERSION = 1;
const HEADER = 7;

function toBase64Url(bytes: Uint8Array) {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromBase64Url(text: string) {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, ch => ch.charCodeAt(0));
}

export function encodeGrid(grid: Grid): string {
  const {rows, cols, start, end, cells} = grid;
  const bytes = new Uint8Array(HEADER + Math.ceil(cells.length / 4));
  bytes[0] = VERSION;
  bytes[1] = rows;
  bytes[2] = cols;
  bytes[3] = start >> 8;
  bytes[4] = start & 0xff;
  bytes[5] = end >> 8;
  bytes[6] = end & 0xff;
  for (let i = 0; i < cells.length; i++) {
    bytes[HEADER + (i >> 2)] |= (cells[i] & 3) << ((i & 3) * 2);
  }
  return toBase64Url(bytes);
}

export function decodeGrid(text: string): Grid | null {
  try {
    const bytes = fromBase64Url(text);
    if (bytes.length < HEADER || bytes[0] !== VERSION) return null;
    const rows = bytes[1];
    const cols = bytes[2];
    const size = rows * cols;
    const start = (bytes[3] << 8) | bytes[4];
    const end = (bytes[5] << 8) | bytes[6];
    if (rows < 3 || cols < 3 || start >= size || end >= size) return null;
    if (start === end || bytes.length !== HEADER + Math.ceil(size / 4))
      return null;
    const cells = new Uint8Array(size);
    for (let i = 0; i < size; i++) {
      const value = (bytes[HEADER + (i >> 2)] >> ((i & 3) * 2)) & 3;
      if (value > 2) return null;
      cells[i] = value;
    }
    cells[start] = 0;
    cells[end] = 0;
    return {rows, cols, start, end, cells};
  } catch {
    return null;
  }
}

export function buildShareHash(grid: Grid, algorithm: AlgorithmId) {
  return `#a=${algorithm}&g=${encodeGrid(grid)}`;
}

export function parseShareHash(hash: string): {
  grid: Grid | null;
  algorithm: AlgorithmId | null;
} {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const a = params.get('a');
  const g = params.get('g');
  return {
    grid: g ? decodeGrid(g) : null,
    algorithm: ALGORITHMS.some(x => x.id === a) ? (a as AlgorithmId) : null,
  };
}
