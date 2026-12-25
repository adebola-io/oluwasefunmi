// Turns the Westminster assets into two packs: `first` (all the opening view needs) and `full` (everything, fetched after that).
// Westminster keeps its city in a different form from the other cities, so it has a script of its own.
//   node scripts/pack-london.mjs <its assets folder>        needs cwebp and dwebp
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const [from, ...flags] = process.argv.slice(2);
if (!from) throw new Error("usage: pack-london.mjs <assets>");
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const option = (name, usual) => flags.find((f) => f.startsWith(`--${name}=`))?.slice(name.length + 3) ?? usual;
const to = option("to", path.join(root, "public/cities/london"));
const lists = JSON.parse(fs.readFileSync(option("lists", path.join(root, "source/features/playground/experiments/postcards/cities/london/opening-lists.json"))));
fs.rmSync(to, { recursive: true, force: true });

const read = (n) => fs.readFileSync(path.join(from, n));
const write = (n, b) => { fs.mkdirSync(path.dirname(path.join(to, n)), { recursive: true }); fs.writeFileSync(path.join(to, n), b); };
const unzip = (n) => zlib.gunzipSync(Buffer.from(JSON.parse(read(n)).z, "base64"));
const zip = (b) => zlib.gzipSync(b, { level: 9 });

// The city. The first pack keeps the same layout, with nothing in the places of what the opening view never shows.
const meta = JSON.parse(read("scene.json")), all = unzip("scene.bin.json"), first = Buffer.from(all), [far, trees, pieces] = lists;
write("meta.json", read("scene.json"));
write("full/city.pack", zip(all));
for (const [key, size, seen] of [["far", 16, far], ["trees", 8, trees]]) { const m = meta[key]; first.fill(0, m.o, m.o + m.n * size); for (const [tile, count] of seen) { const a = m.o + m.t[tile][0] * size; all.copy(first, a, a, a + count * size); } }
[...meta.hero, ...meta.city].forEach((c, i) => { if (!pieces.includes(i)) { first.fill(0, c.v, c.v + c.n * 20); first.fill(0, c.i, c.i + c.k * 4); } });
write("first/city.pack", zip(first));

// Pictures sent once, and pictures that go in smaller first: how often each is halved, no further than the opening view can tell.
for (const n of ["light", "shadow", "ao", "far", "ripple", "cloud"]) write(`first/${n}.webp`, read(`${n}.webp`));
for (const n of ["lightn", "glow", "mat", "dial", "col", "rel", "gls", "plants"]) write(`full/${n}.webp`, read(`${n}.webp`));
write("first/mat.webp", read("mat.webp"));
const SMALLER = { col: 2, rel: 2, gls: 1, plants: 1, dial: 2 };
const size = (n) => { const b = read(n), at = b.indexOf("VP8", 12), id = b.toString("latin1", 12, 16); if (id === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]; if (id === "VP8L") { const v = b.readUInt32LE(21); return [(v & 16383) + 1, ((v >> 14) & 16383) + 1]; } return [b.readUInt16LE(at + 14) & 16383, b.readUInt16LE(at + 16) & 16383]; };
for (const [n, times] of Object.entries(SMALLER)) { const [w, h] = size(`${n}.webp`); execFileSync("cwebp", ["-quiet", "-exact", "-m", "6", "-q", "80", "-alpha_q", "100", "-resize", String(w >> times), String(h >> times), path.join(from, `${n}.webp`), "-o", path.join(to, `first/${n}.webp`)]); }

// Compressed pictures: a head, then each column of words as a table of its values and where each one goes.
const words = (u) => { const lv = u.readUInt32LE(12); let p = 16 + lv * 4; const k = u.readUInt32LE(p), n = u.readUInt32LE(p + 4), body = Buffer.alloc(k * n * 4); p += 8; const tables = [];
  for (let c = 0; c < k; c++) { const m = u.readUInt32LE(p), table = Array.from({ length: m }, (_, i) => u.readUInt32LE(p + 4 + i * 4)); tables.push(table); p += 4 + m * 4; for (let i = 0; i < n; i++) body.writeUInt32LE(table[u[p + i] | (u[p + n + i] << 8)], (i * k + c) * 4); p += 2 * n; }
  return { head: [0, 4, 8, 12].map((o) => u.readUInt32LE(o)), sizes: Array.from({ length: lv }, (_, i) => u.readUInt32LE(16 + i * 4)), k, body, tables }; };
const smaller = ({ head: [w, h, layers, lv], sizes, k, body, tables }) => ({ head: [w >> 1, h >> 1, layers, lv - 1], sizes: sizes.slice(1), k, body: body.subarray(sizes[0]), tables });
const pack = ({ head, sizes, k, body, tables }) => { const n = body.length / 4 / k, start = Buffer.alloc(16 + sizes.length * 4 + 8), parts = [start]; [...head, ...sizes, k, n].forEach((v, i) => start.writeUInt32LE(v, i * 4));
  for (let c = 0; c < k; c++) { const used = new Set(); for (let i = 0; i < n; i++) used.add(body.readUInt32LE((i * k + c) * 4)); const table = tables[c].filter((v) => used.has(v)), at = new Map(table.map((v, i) => [v, i])), t = Buffer.alloc(4 + table.length * 4), where = Buffer.alloc(2 * n); t.writeUInt32LE(table.length, 0); table.forEach((v, i) => t.writeUInt32LE(v, 4 + i * 4)); for (let i = 0; i < n; i++) { const j = at.get(body.readUInt32LE((i * k + c) * 4)); where[i] = j; where[n + i] = j >> 8; } parts.push(t, where); }
  return Buffer.concat(parts); };
for (const n of ["col", "rel", "plants"]) { const u = unzip(`${n}.etc.json`); write(`full/${n}.pack`, zip(u)); let p = words(u); for (let i = 0; i < SMALLER[n]; i++) p = smaller(p); write(`first/${n}.pack`, zip(pack(p))); }

const sum = (ok) => fs.readdirSync(path.join(to, "first")).filter(ok).reduce((s, n) => s + fs.statSync(path.join(to, "first", n)).size, 0) / 1e6, both = new Set(["col", "rel", "plants"]);
console.log("london first, with compressed pictures", sum((n) => n.endsWith(".pack") || !(both.has(n.split(".")[0]) || n === "gls.webp")).toFixed(2), "MB; without", sum((n) => n === "city.pack" || n.endsWith(".webp")).toFixed(2), "MB");
