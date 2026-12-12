// Builds src/data/lichessBook.json from the lichess-org/chess-openings TSV files (CC0).
// Run: node scripts/build-lichess-book.mjs
// Position based (EPD hash) => transpositions are recognised as book too.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Chess } from 'chess.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'data', 'chess-openings');

// 32-bit FNV-1a -> 8 hex chars (must match src/lib/lichessBook.ts)
function hash(epd) {
  let h = 0x811c9dc5;
  for (let i = 0; i < epd.length; i++) { h ^= epd.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
const epdOf = (fen) => fen.split(' ').slice(0, 4).join(' ');

const book = new Set();
const names = {}; // hash -> [eco, name]  (final position of a named line; longest line wins)
const depthOf = {};
let lines = 0;
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  const rows = fs.readFileSync(path.join(dir, `${f}.tsv`), 'utf8').split('\n').slice(1).filter(Boolean);
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t');
    const c = new Chess();
    c.loadPgn(pgn);
    const plies = c.history().length;
    const replay = new Chess();
    for (const mv of c.history()) { replay.move(mv); book.add(hash(epdOf(replay.fen()))); }
    const h = hash(epdOf(replay.fen()));
    if (!(h in names) || plies > depthOf[h]) { names[h] = [eco, name]; depthOf[h] = plies; }
    lines++;
  }
}
const out = { source: 'lichess-org/chess-openings (CC0)', lines, book: [...book].sort().join(' '), names };
fs.writeFileSync(path.join(root, 'src', 'data', 'lichessBook.json'), JSON.stringify(out));
console.log(`lines=${lines} bookPositions=${book.size} named=${Object.keys(names).length}`);
