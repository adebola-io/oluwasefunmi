// Turns a city's asset folder into two packs: `first` (all the opening view needs) and `full` (everything, fetched after that).
//   node scripts/pack-city.mjs <city> <its assets folder>        needs cwebp
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

// `whole` pictures go in the first pack as they are. The rest go in smaller: a share of their size, or a width in pixels.
// `plain` ones have no phone version. `later` ones are only in the full pack.
const CITIES = {
  lagos: {
    data: "lagos",
    records: [["houses", 16], ["trees", 8], ["tanks", 8]],
    plain: ["ripple", "cloud", "wshadow"],
    whole: ["bridge", "light"],
    smaller: { layers: 0.5, matmap: 0.5, plants: 0.5, near: 1024, far: 1024 },
    later: ["leaf", "lightn", "glow", "windows", "rooms"],
    widest: { near: 2048 },
  },
  "new-york": {
    data: "liberty",
    records: [["houses", 16], ["trees", 8]],
    plain: ["ripple"],
    whole: ["shade"],
    smaller: { lady: 0.5, layers: 0.5, matmap: 1, plants: 0.5, far: 1024, sky: 0.5 },
    later: ["leaf", "ladynight", "glow", "windows"],
    widest: {},
  },
  rome: {
    data: "rome",
    records: [["houses", 16], ["walls", 16], ["build", 20], ["trees", 16]],
    plain: ["cloud"],
    whole: ["mat1", "mat2", "far"],
    smaller: { light: 0.5, layers: 0.5, plants: 0.5 },
    later: ["leaf", "lightn", "glow", "windows", "rooms"],
    widest: {},
  },
  tokyo: {
    data: "senso",
    records: [["houses", 16], ["build", 20], ["trees", 16]],
    plain: ["cloud"],
    whole: ["far"],
    smaller: { light: 0.5, layers: 0.5, plants: 0.5, mat1: 0.5, mat2: 0.5, signs: 0.5 },
    later: ["leaf", "lightn", "glow", "windows", "rooms", "groundn"],
    widest: {},
    clear: ["mat1", "mat2"], // their see-through channel holds a measurement, so the colours under it must survive
  },
};

const [name, from] = process.argv.slice(2);
const city = CITIES[name];
if (!city || !from) throw new Error(`usage: pack-city.mjs <${Object.keys(CITIES).join("|")}> <assets>`);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const to = path.join(root, "public/cities", name);
const lists = JSON.parse(fs.readFileSync(path.join(root, "source/features/playground/experiments/postcards/cities", name, "opening-lists.json")));
fs.rmSync(to, { recursive: true, force: true });

const read = (n) => fs.readFileSync(path.join(from, n));
const write = (n, b) => { fs.mkdirSync(path.dirname(path.join(to, n)), { recursive: true }); fs.writeFileSync(path.join(to, n), b); };
const unzip = (n) => { const { z, f, n: size, g } = JSON.parse(read(n)), u = zlib.gunzipSync(Buffer.from(z, "base64")); return f ? add(u, JSON.parse(typeof f === "string" ? f : JSON.stringify(f)), +size) : g ? weave(u, g) : u; };
const zip = (b) => zlib.gzipSync(b, { level: 9 });
// Rome's files come with their numbers reordered, which packs them a good deal smaller, and leave the same way. `add` and `weave` undo it here as in its scene.
const add = (u, F, size) => { const out = Buffer.alloc(size); let p = 0, q = 0; const copy = (n) => { u.copy(out, q, p, p + n); p += n; q += n; };
  for (const [kind, o, n, c] of F) { copy(o - q); if (kind === 0) { for (let k = 0; k < c; k++) for (let i = 0, v = 0, s = p + k * n; i < n; i++, s++) { const z = u[s] | (u[s + n * c] << 8); v = (v + ((z >> 1) ^ -(z & 1))) & 65535; out.writeUInt16LE(v, o + (i * c + k) * 2); } p += 2 * n * c; q += 2 * n * c; }
    else { for (let i = 0, v = 0; i < n; i++) { const z = u[p + i] | (u[p + n + i] << 8) | (u[p + 2 * n + i] << 16); v += (z >> 1) ^ -(z & 1); out.writeUIntLE(v, o + i * c, c); } p += 3 * n; q += n * c; } } copy(u.length - p); return out; };
const less = (u, F) => { const parts = []; let q = 0; for (const [kind, o, n, c] of F) { parts.push(u.subarray(q, o)); const w = kind === 0 ? 2 * n * c : 3 * n, out = Buffer.alloc(w);
    if (kind === 0) for (let k = 0; k < c; k++) for (let i = 0, was = 0, s = k * n; i < n; i++, s++) { const v = u.readUInt16LE(o + (i * c + k) * 2), d = ((v - was) << 16) >> 16, z = ((d << 1) ^ (d >> 31)) & 65535; was = v; out[s] = z; out[s + n * c] = z >> 8; }
    else for (let i = 0, was = 0; i < n; i++) { const v = u.readUIntLE(o + i * c, c), d = v - was, z = (d << 1) ^ (d >> 31); was = v; out[i] = z; out[i + n] = z >> 8; out[i + 2 * n] = z >> 16; }
    parts.push(out); q = o + (kind === 0 ? 2 * n * c : n * c); } parts.push(u.subarray(q)); return Buffer.concat(parts); };
const threads = (u, G, there) => { const h = 16 + 4 * u.readUInt32LE(12), W = G.reduce((a, b) => a + b), N = (u.length - h) / 2 / W, out = Buffer.from(u); let s = h, c = 0; for (const g of G) { for (let i = 0; i < N; i++) for (let k = 0; k < g; k++, s += 2) { const at = h + (i * W + c + k) * 2; there ? u.copy(out, at, s, s + 2) : u.copy(out, s, at, at + 2); } c += g; } return out; };
const weave = (u, G) => threads(u, G, true);

// The city's records. The first pack keeps the same layout but blanks every house and tree the opening view never draws; blanks compress to nothing.
const meta = JSON.parse(read(`${city.data}.json`));
const all = unzip(`${city.data}.bin.json`);
const code = JSON.parse(read(`${city.data}.bin.json`)), order = code.f && (typeof code.f === "string" ? JSON.parse(code.f) : code.f), numbers = (b) => zip(order ? less(b, order) : b);
if (order) Object.assign(meta, { order, size: +code.n });
write("meta.json", order ? JSON.stringify(meta) : read(`${city.data}.json`));
write("full/city.pack", numbers(all));
const first = Buffer.from(all);
city.records.forEach(([key, size], i) => {
  const m = meta[key];
  if (m.v !== undefined) { // houses that share corners: a list of corners, and a list joining them into triangles
    const joins = new Uint8Array(m.k), corners = new Uint8Array(m.n);
    for (const [tile, count] of lists[i]) joins.fill(1, m.t[tile][0], m.t[tile][0] + count);
    joins.forEach((on, k) => { const at = m.i + k * 4; if (on) corners[all.readUInt32LE(at)] = 1; else if (k) first.copy(first, at, at - 4, at); else first.fill(0, at, at + 4); });
    corners.forEach((on, k) => { const at = m.v + k * size; if (!on) { if (k) first.copy(first, at, at - size, at); else first.fill(0, at, at + size); } });
    return;
  }
  first.fill(0, m.o, m.o + m.n * size);
  for (const [tile, count] of lists[i]) { const a = m.o + m.t[tile][0] * size; all.copy(first, a, a, a + count * size); }
});
write("first/city.pack", numbers(first));

// Pictures for laptops.
const webp = (n, out, size, q) => {
  fs.mkdirSync(path.dirname(path.join(to, out)), { recursive: true });
  if (city.clear?.includes(n.split(".")[0])) { // halved by hand: cwebp would blacken the colours
    const [w, h] = dims(n), [W, H] = size, pam = execFileSync("dwebp", ["-quiet", path.join(from, n), "-pam", "-o", "-"], { maxBuffer: 1e9 }), d = pam.subarray(pam.indexOf("ENDHDR\n") + 7), a = Buffer.alloc(W * H * 4), small = path.join(to, `${out}.pam`);
    if (W * 2 !== w || H * 2 !== h) throw new Error(`${n} can only be halved`);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) { const o = (y * 2 * w + x * 2) * 4 + c; a[(y * W + x) * 4 + c] = (d[o] + d[o + 4] + d[o + w * 4] + d[o + w * 4 + 4] + 2) >> 2; }
    fs.writeFileSync(small, Buffer.concat([Buffer.from(`P7\nWIDTH ${W}\nHEIGHT ${H}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`), a])); execFileSync("cwebp", ["-quiet", "-exact", "-m", "6", "-q", String(q), "-alpha_q", "100", small, "-o", path.join(to, out)]); fs.rmSync(small); return;
  }
  execFileSync("cwebp", ["-quiet", "-exact", "-m", "6", "-q", String(q), "-alpha_q", "100", "-resize", ...size.map(String), path.join(from, n), "-o", path.join(to, out)]);
};
const dims = (n) => { const b = read(n), at = b.indexOf("VP8", 12), id = b.toString("latin1", 12, 16); // width and height straight from the file
  if (id === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (id === "VP8L") { const v = b.readUInt32LE(21); return [(v & 16383) + 1, ((v >> 14) & 16383) + 1]; }
  return [b.readUInt16LE(at + 14) & 16383, b.readUInt16LE(at + 16) & 16383]; };
for (const n of [...city.plain, ...city.whole]) write(`first/${n}.webp`, read(`${n}.webp`));
for (const [n, share] of Object.entries(city.smaller)) {
  const [w, h] = dims(`${n}.webp`), k = share > 1 ? share / w : share, widest = city.widest[n] ?? w;
  if (k === 1) write(`first/${n}.webp`, read(`${n}.webp`)); // small enough to send once
  else { webp(`${n}.webp`, `first/${n}.webp`, [Math.round(w * k), Math.round(h * k)], 80); if (w > widest) webp(`${n}.webp`, `full/${n}.webp`, [widest, Math.round((h * widest) / w)], 86); else write(`full/${n}.webp`, read(`${n}.webp`)); }
}
for (const n of city.later) write(`full/${n}.webp`, read(`${n}.webp`));

// Pictures for phones (ETC2). These already hold every smaller size inside, so the first pack just leaves the largest one out.
const halve = (u) => { const w = u.readUInt32LE(0), h = u.readUInt32LE(4), n = u.readUInt32LE(8), lv = u.readUInt32LE(12), top = u.readUInt32LE(16);
  const head = Buffer.alloc(16 + (lv - 1) * 4); head.writeUInt32LE(w >> 1, 0); head.writeUInt32LE(h >> 1, 4); head.writeUInt32LE(n, 8); head.writeUInt32LE(lv - 1, 12); u.copy(head, 16, 20, 16 + lv * 4); return Buffer.concat([head, u.subarray(16 + lv * 4 + top)]); };
const picture = (n, u) => { const { g } = JSON.parse(read(`${n}.etc.json`)); return zip(g ? threads(u, g, false) : u); };
for (const n of city.whole) write(`first/${n}.pack`, picture(n, unzip(`${n}.etc.json`)));
for (const n of Object.keys(city.smaller)) { const u = unzip(`${n}.etc.json`); write(`first/${n}.pack`, picture(n, halve(u))); write(`full/${n}.pack`, picture(n, u)); }
for (const n of city.later) write(`full/${n}.pack`, picture(n, unzip(`${n}.etc.json`)));
write("full/plants3d.json", read("plants3d.json"));
write("full/night.json", read("night.bin.json"));

const size = (d, ok) => fs.readdirSync(path.join(to, d)).filter(ok).reduce((s, n) => s + fs.statSync(path.join(to, d, n)).size, 0) / 1e6;
const shared = (n) => n === "city.pack" || city.plain.includes(n.split(".")[0]);
console.log(name, "first, laptop", size("first", (n) => shared(n) || n.endsWith(".webp")).toFixed(2), "MB; phone", size("first", (n) => shared(n) || n.endsWith(".pack")).toFixed(2), "MB");
