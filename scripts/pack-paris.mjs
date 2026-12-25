// Turns the Paris assets into two packs: `first` (all the opening view needs) and `full` (everything, fetched after that).
// Paris keeps its city in a different form from the other cities, so it has a script of its own.
//   node scripts/pack-paris.mjs <its assets folder>        needs cwebp and dwebp
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const [from, ...flags] = process.argv.slice(2);
if (!from) throw new Error("usage: pack-paris.mjs <assets>");
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const option = (name, usual) => flags.find((f) => f.startsWith(`--${name}=`))?.slice(name.length + 3) ?? usual;
const to = option("to", path.join(root, "public/cities/paris"));
const lists = JSON.parse(fs.readFileSync(option("lists", path.join(root, "source/features/playground/experiments/postcards/cities/paris/opening-lists.json"))));
fs.rmSync(to, { recursive: true, force: true });

const write = (n, b) => { fs.mkdirSync(path.dirname(path.join(to, n)), { recursive: true }); fs.writeFileSync(path.join(to, n), b); };
const zip = (b) => zlib.gzipSync(b, { level: 8 });
// The numbers come dressed as a greyscale PNG.
const undress = (n) => {
  const u = fs.readFileSync(path.join(from, `${n}.png`)), W = u.readUInt32BE(16), H = u.readUInt32BE(20), parts = [];
  for (let p = 8; p < u.length;) { const l = u.readUInt32BE(p); if (u.toString("latin1", p + 4, p + 8) === "IDAT") parts.push(u.subarray(p + 8, p + 8 + l)); p += 12 + l; }
  const a = zlib.inflateSync(Buffer.concat(parts)), out = Buffer.alloc(W * H);
  for (let y = 0; y < H; y++) a.copy(out, y * W, y * (W + 1) + 1, (y + 1) * (W + 1));
  return out;
};
// Each list is kept as differences from the entry before, one byte of every number at a time.
const decode = (u, { n, c, w, o }) => {
  const out = w === 2 ? new Int16Array(n * c) : new Int32Array(n * c), N = n * c;
  for (let k = 0; k < c; k++) for (let i = 0, s = 0, p = o + k * n; i < n; i++, p++) { s = (s + (u[p] | (u[p + N] << 8) | (w === 4 ? (u[p + 2 * N] << 16) | (u[p + 3 * N] << 24) : 0))) | 0; out[i * c + k] = s; }
  return out;
};
const encode = (a, { n, c, w }) => {
  const N = n * c, out = Buffer.alloc(N * w);
  for (let k = 0; k < c; k++) for (let i = 0, was = 0, p = k * n; i < n; i++, p++) { const v = a[i * c + k], d = (v - was) | 0; was = v; for (let b = 0; b < w; b++) out[p + b * N] = d >> (8 * b); }
  return out;
};
/** Leaves out every entry that is not wanted by repeating the last one that is, which compresses to nothing. */
const blank = (a, c, wanted) => { for (let i = 0; i < wanted.length; i++) if (!wanted[i]) for (let k = 0; k < c; k++) a[i * c + k] = i ? a[(i - 1) * c + k] : 0; };

const meta = JSON.parse(fs.readFileSync(path.join(from, "paris.json")));
const boxes = { core: undress("core"), near: undress("near"), far: undress("far"), outer: undress("outer"), fine: undress("fine") };
const listsOf = { core: meta.core, near: meta.near, far: meta.far_, outer: meta.outer, fine: meta.fine };
const seen = (key, n) => { if (!lists.ranges) return null; const out = new Uint8Array(n); for (const [a, m] of lists.ranges[key] ?? []) out.fill(1, a, a + m); return out; };
// Which corners belong to which joining lists. The river's quays share the land's corners.
const joins = { blkV: ["blkI"], cityV: ["cityI"], city2V: ["city2I"], farV: ["farI"], fineV: ["fineI"], landV: ["landI", "quayI"], modelV: ["modelI"] };
const whole = new Set(["towerV", "farLandV", "farLandI"]); // needed at once, and small
const all = {}, spec = {};
for (const [f, l] of Object.entries(listsOf)) for (const q of l) { all[q.k] = decode(boxes[f], q); spec[q.k] = q; }
const packs = { city: ["core", "near", "far"], outer: ["outer", "fine"] };
meta.first = {}; meta.full = {};
for (const [name, files] of Object.entries(packs)) {
  const keys = files.flatMap((f) => listsOf[f].map((q) => q.k));
  for (const stage of ["first", "full"]) {
    const parts = []; let o = 0; meta[stage][name] = [];
    for (const k of keys) {
      const q = spec[k]; if (stage === "full" && whole.has(k)) continue;
      const a = all[k].slice();
      if (stage === "first" && !whole.has(k) && lists.ranges) {
        let wanted;
        if (joins[k]) { wanted = new Uint8Array(q.n); for (const j of joins[k]) { const s = seen(j, spec[j].n); s.forEach((on, i) => { if (on) wanted[all[j][i]] = 1; }); } } else wanted = seen(k, q.n);
        blank(a, q.c, wanted);
      }
      const b = encode(a, q); parts.push(b); meta[stage][name].push({ k, o, n: q.n, c: q.c, w: q.w }); o += b.length;
    }
    write(`${stage}/${name}.pack`, zip(Buffer.concat(parts)));
  }
}
for (const k of ["core", "near", "far_", "outer", "fine"]) delete meta[k];
write("meta.json", JSON.stringify(meta));
write("full/night.pack", zip(undress("night")));
write("full/sight.pack", zip(undress("sight")));

// Ground pictures lie on the map, so the first pack can leave out whatever is behind the camera. [metres across, west edge, south edge]
const GROUND = { mat: [3200, -1600, -1700], shade: [3200, -1600, -1700], farmat: [8192, -4096, -4096], ortho: [12000, -6000, -6000] };
const { eye, target, angle } = lists.view, unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const ahead = unit(target.map((x, i) => x - eye[i])), right = unit(cross(ahead, [0, 0, 1])), up = cross(right, ahead), half = Math.tan((angle * Math.PI) / 360) * 1.08;
const inView = (x, y) => [0, 45, 90].some((z) => { const v = [x - eye[0], y - eye[1], z - eye[2]], d = dot(v, ahead); return d > 1 && Math.abs(dot(v, right)) < half * d + 12 && Math.abs(dot(v, up)) < half * d + 12; });
/** Asks, for a square of the picture counted from its south-west corner, whether the opening view shows it. */
const asker = (n, cells) => { const [size, west, south] = GROUND[n], cell = size / cells, map = new Uint8Array(cells * cells); for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) map[j * cells + i] = inView(west + (i + 0.5) * cell, south + (j + 0.5) * cell) ? 1 : 0; return (i, j) => map[j * cells + i]; };

// The pictures. `less`: how often the first pack halves them, no further than the opening view can tell. The rest go in whole, minus what is out of sight.
const PICTURES = { facA: { less: 2 }, facN: { less: 2 }, iron: { less: 1 }, tiles: { less: 2 }, plants: { less: 1 }, mat: { widest: 2048 }, farmat: {}, ortho: {}, shade: { phone: false } };
const PLAIN = ["tshadow", "ripple", "cloud"], LATER = ["glow", "farglow"];
const open = (n) => { const b = execFileSync("dwebp", ["-quiet", path.join(from, `${n}.webp`), "-pam", "-o", "-"], { maxBuffer: 1 << 28 }), end = b.indexOf("ENDHDR\n") + 7, head = b.toString("latin1", 0, end); return { w: +/WIDTH (\d+)/.exec(head)[1], h: +/HEIGHT (\d+)/.exec(head)[1], a: Buffer.from(b.subarray(end)) }; };
const halve = ({ w, h, a }) => { const W = w >> 1, H = h >> 1, out = Buffer.alloc(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 4; k++) { const p = (y * 2 * w + x * 2) * 4 + k; out[(y * W + x) * 4 + k] = (a[p] + a[p + 4] + a[p + w * 4] + a[p + w * 4 + 4] + 2) >> 2; } return { w: W, h: H, a: out }; };
const save = ({ w, h, a }, n, q) => { const tmp = path.join(to, "tmp.pam"); write("tmp.pam", Buffer.concat([Buffer.from(`P7\nWIDTH ${w}\nHEIGHT ${h}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`), a])); execFileSync("cwebp", ["-quiet", "-exact", "-m", "6", "-q", String(q), "-alpha_q", "100", tmp, "-o", path.join(to, n)]); fs.rmSync(tmp); };
const smaller = (u) => { const w = u.readUInt32LE(0), h = u.readUInt32LE(4), n = u.readUInt32LE(8), lv = u.readUInt32LE(12), top = u.readUInt32LE(16), head = Buffer.alloc(16 + (lv - 1) * 4); head.writeUInt32LE(w >> 1, 0); head.writeUInt32LE(h >> 1, 4); head.writeUInt32LE(n, 8); head.writeUInt32LE(lv - 1, 12); u.copy(head, 16, 20, 16 + lv * 4); return Buffer.concat([head, u.subarray(16 + lv * 4 + top)]); };

for (const n of PLAIN) write(`first/${n}.webp`, fs.readFileSync(path.join(from, `${n}.webp`)));
for (const n of LATER) { write(`full/${n}.webp`, fs.readFileSync(path.join(from, `${n}.webp`))); write(`full/${n}.pack`, zip(undress(`${n}.etc`))); }
write("full/tall.webp", fs.readFileSync(path.join(from, "tall.webp")));
for (const [n, { less = 0, widest = Infinity, phone = true }] of Object.entries(PICTURES)) {
  // laptops without phone-style pictures: the top row is the north
  let p = open(n);
  if (p.w > widest) { while (p.w > widest) p = halve(p); save(p, `full/${n}.webp`, 84); } else write(`full/${n}.webp`, fs.readFileSync(path.join(from, `${n}.webp`)));
  for (let i = 0; i < less; i++) p = halve(p);
  if (GROUND[n]) { const cells = p.w >> 3, ask = asker(n, cells), a = Buffer.from(p.a); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (!ask(x >> 3, cells - 1 - (y >> 3))) a.fill(0, (y * p.w + x) * 4, (y * p.w + x) * 4 + 4); p = { ...p, a }; }
  save(p, `first/${n}.webp`, n === "shade" ? 97 : 82);
  if (!phone) continue;
  // everybody else: blocks of 4 by 4 dots with every smaller size inside, the first row the south
  let u = undress(`${n}.etc`); const w = u.readUInt32LE(0), h = u.readUInt32LE(4), lv = u.readUInt32LE(12), layers = Math.max(1, u.readUInt32LE(8)), size = u.readUInt32LE(16);
  u = u.subarray(0, 16 + lv * 4 + Array.from({ length: lv }, (_, i) => u.readUInt32LE(16 + i * 4)).reduce((a, b) => a + b, 0)); write(`full/${n}.pack`, zip(u));
  for (let i = 0; i < less; i++) u = smaller(u);
  if (GROUND[n]) { u = Buffer.from(u); const across = w >> 2, bytes = size / (across * (h >> 2) * layers), ask = asker(n, across), at = 16 + lv * 4; for (let j = 0; j < h >> 2; j++) for (let i = 0; i < across; i++) if (!ask(i, j)) u.fill(0, at + (j * across + i) * bytes, at + (j * across + i + 1) * bytes); }
  write(`first/${n}.pack`, zip(u));
}

const sum = (ok) => fs.readdirSync(path.join(to, "first")).filter(ok).reduce((s, n) => s + fs.statSync(path.join(to, "first", n)).size, 0) / 1e6, shared = (n) => n === "city.pack" || PLAIN.includes(n.split(".")[0]) || n === "shade.webp", numbers = (n) => n === "city.pack" || n === "outer.pack", m = fs.statSync(path.join(to, "meta.json")).size / 1e6;
const laptop = sum((n) => shared(n) || n.endsWith(".pack")) + m;
console.log("paris first, laptop", laptop.toFixed(2), "MB; laptop without phone-style pictures", (sum((n) => numbers(n) || n.endsWith(".webp")) + m).toFixed(2), "MB; phone", (laptop - fs.statSync(path.join(to, "first/outer.pack")).size / 1e6).toFixed(2), "MB");
