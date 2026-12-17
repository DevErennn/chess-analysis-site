// Builds src/data/eliteBook.json: opening positions that strong players really reach often.
// Source: Lichess Elite Database (https://database.nikonoel.fr, 2400+ vs 2200+, no bullet),
// filtered from the CC0 Lichess game database. The PGN files are large and are not committed.
// Run: node scripts/build-elite-book.mjs <file.pgn> [more.pgn]
//
// lichessBook.json only contains NAMED lines, so ordinary games leave it after a few moves.
// This file adds the common continuations. A position is kept when it was reached by a move
// played in at least MIN_GAMES games AND by at least MIN_SHARE of the players in that position.
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import { Chess } from 'chess.js';

const MIN_GAMES = 25;
const MIN_SHARE = 0.002;
const MAX_PLIES = 24;

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('Usage: node scripts/build-elite-book.mjs <file.pgn> [more.pgn]');
  process.exit(1);
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 32-bit FNV-1a -> 8 hex chars (must match src/lib/lichessBook.ts)
function hash(epd) {
  let h = 0x811c9dc5;
  for (let i = 0; i < epd.length; i++) { h ^= epd.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
const epdOf = (fen) => fen.split(' ').slice(0, 4).join(' ');

// 1) Count move sequences in a trie (no chess logic needed, so it is fast).
const trie = { n: 0, next: new Map() };
let games = 0;
function addGame(text) {
  const sans = text.replace(/\{[^}]*\}/g, ' ').replace(/\d+\.+/g, ' ').split(/\s+/).filter(Boolean);
  let node = trie;
  node.n++;
  games++;
  for (let i = 0; i < Math.min(MAX_PLIES, sans.length); i++) {
    const san = sans[i];
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(san)) break;
    let child = node.next.get(san);
    if (!child) node.next.set(san, (child = { n: 0, next: new Map() }));
    child.n++;
    node = child;
  }
}
for (const file of files) {
  let moves = '';
  for await (const line of readline.createInterface({ input: fs.createReadStream(file) })) {
    if (line.startsWith('[')) continue;
    if (line.trim() === '') {
      if (moves) addGame(moves);
      moves = '';
    } else if (moves.length < 400) moves += ' ' + line;
  }
  if (moves) addGame(moves);
}

// 2) Merge move orders by position, one ply at a time, so transpositions add up.
const book = new Set();
let level = new Map([[epdOf(new Chess().fen()), { fen: new Chess().fen(), nodes: [trie] }]]);
for (let ply = 0; ply < MAX_PLIES && level.size > 0; ply++) {
  const nextLevel = new Map();
  for (const { fen, nodes } of level.values()) {
    const total = nodes.reduce((s, n) => s + n.n, 0);
    const bySan = new Map();
    for (const node of nodes) {
      for (const [san, child] of node.next) {
        const list = bySan.get(san);
        if (list) list.push(child); else bySan.set(san, [child]);
      }
    }
    for (const [san, children] of bySan) {
      const n = children.reduce((s, c) => s + c.n, 0);
      if (n < MIN_GAMES || n < total * MIN_SHARE) continue;
      const chess = new Chess(fen);
      chess.move(san);
      const after = chess.fen();
      const epd = epdOf(after);
      book.add(hash(epd));
      const merged = nextLevel.get(epd);
      if (merged) merged.nodes.push(...children); else nextLevel.set(epd, { fen: after, nodes: [...children] });
    }
  }
  level = nextLevel;
}

const named = new Set(
  JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'lichessBook.json'), 'utf8')).book.split(' ')
);
const extra = [...book].filter((h) => !named.has(h)).sort();
const out = { source: 'Lichess Elite Database (filtered from the CC0 Lichess database)', games, book: extra.join(' ') };
fs.writeFileSync(path.join(root, 'src', 'data', 'eliteBook.json'), JSON.stringify(out));
console.log(`games=${games} positions=${book.size} new=${extra.length} (named book: ${named.size})`);
