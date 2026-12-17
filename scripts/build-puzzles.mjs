// Builds public/puzzles/<rating>.json and src/data/puzzleIndex.json from the Lichess puzzle database.
// Source: https://database.lichess.org/#puzzles (CC0). The download is large and is not committed.
// Run: node scripts/build-puzzles.mjs <lichess_db_puzzle.csv.zst>
//
// Each rating band is a separate file, so a visitor only downloads the bands near their level.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { Chess } from 'chess.js';

const THEMES = [
  'mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'discoveredAttack', 'sacrifice', 'deflection',
  'attraction', 'hangingPiece', 'trappedPiece', 'backRankMate', 'promotion', 'defensiveMove', 'quietMove', 'endgame',
];
const FIRST_BAND = 400;
const LAST_BAND = 2600;
const BAND_WIDTH = 200;
const PER_BAND = 1300;
const MIN_PER_THEME = 60;
const MIN_POPULARITY = 90;
const MIN_PLAYS = 1000;
const MAX_DEVIATION = 90;

const file = process.argv[2];
if (!file) {
  console.error('Usage: node scripts/build-puzzles.mjs <lichess_db_puzzle.csv.zst>');
  process.exit(1);
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Stable pseudo-random order, so a rebuild from the same file gives the same selection.
function rank(id) {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12;
  return h >>> 0;
}

const bands = new Map();
for (let b = FIRST_BAND; b <= LAST_BAND; b += BAND_WIDTH) bands.set(b, []);

// The download is in pzstd format: each zstd frame follows a 12-byte skippable frame that holds its size.
// Node's streaming decompressor does not accept that, so the frames are read one by one.
function* readLines(archive) {
  const fd = fs.openSync(archive, 'r');
  const header = Buffer.alloc(12);
  let rest = Buffer.alloc(0);
  while (fs.readSync(fd, header, 0, 12, null) === 12) {
    if (header.readUInt32LE(0) !== 0x184d2a50 || header.readUInt32LE(4) !== 4) throw new Error('Unexpected archive format');
    const frame = Buffer.alloc(header.readUInt32LE(8));
    if (fs.readSync(fd, frame, 0, frame.length, null) !== frame.length) throw new Error('Archive is incomplete');
    const data = Buffer.concat([rest, zlib.zstdDecompressSync(frame)]);
    const end = data.lastIndexOf(10) + 1;
    rest = data.subarray(end);
    yield* data.toString('utf8', 0, end).trimEnd().split('\n');
  }
  fs.closeSync(fd);
  if (rest.length > 0) yield rest.toString('utf8');
}

let total = 0;
for (const line of readLines(file)) {
  const [id, fen, moves, rating, deviation, popularity, plays, themes] = line.split(',');
  if (id === 'PuzzleId') continue;
  total++;
  if (+popularity < MIN_POPULARITY || +plays < MIN_PLAYS || +deviation > MAX_DEVIATION) continue;
  const band = bands.get(Math.floor(+rating / BAND_WIDTH) * BAND_WIDTH);
  if (!band) continue;
  const own = themes.split(' ');
  const codes = THEMES.map((t, i) => (own.includes(t) ? i.toString(36) : '')).join('');
  band.push({ id, fen, moves, rating: +rating, codes, rank: rank(id) });
}

function isValid(p) {
  try {
    const chess = new Chess(p.fen);
    const moves = p.moves.split(' ');
    if (moves.length < 2 || moves.length % 2 !== 0) return false;
    for (const m of moves) chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    return true;
  } catch {
    return false;
  }
}

const outDir = path.join(root, 'public', 'puzzles');
fs.mkdirSync(outDir, { recursive: true });
let count = 0;
for (const [start, all] of bands) {
  all.sort((a, b) => a.rank - b.rank);
  const chosen = new Set();
  const add = (p) => { if (!chosen.has(p) && isValid(p)) chosen.add(p); };
  // Rare themes first, so that theme training has enough puzzles at every level.
  THEMES.forEach((_, i) => {
    const code = i.toString(36);
    let n = 0;
    for (const p of all) {
      if (n >= MIN_PER_THEME) break;
      if (p.codes.includes(code)) { add(p); n++; }
    }
  });
  for (const p of all) {
    if (chosen.size >= PER_BAND) break;
    add(p);
  }
  const rows = [...chosen].sort((a, b) => a.rank - b.rank).map((p) => [p.id, p.fen, p.moves, p.rating, p.codes]);
  fs.writeFileSync(path.join(outDir, `${start}.json`), JSON.stringify(rows));
  count += rows.length;
  const perTheme = THEMES.map((t, i) => `${t}:${rows.filter((r) => r[4].includes(i.toString(36))).length}`).join(' ');
  console.log(`${start}: ${rows.length} of ${all.length} | ${perTheme}`);
}
fs.writeFileSync(
  path.join(root, 'src', 'data', 'puzzleIndex.json'),
  JSON.stringify({ firstBand: FIRST_BAND, lastBand: LAST_BAND, bandWidth: BAND_WIDTH, count, themes: THEMES }, null, 2) + '\n'
);
console.log(`${count} puzzles selected from ${total}`);
