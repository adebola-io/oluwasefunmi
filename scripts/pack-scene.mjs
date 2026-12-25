// Turns a city's asset folder into two packs: `first` (the whole city, with pictures at half their size) and `full` (the pictures at full size, and the night).
// For cities small enough to send whole. The bigger ones use pack-city.mjs, which leaves out what the opening view never shows.
//   node scripts/pack-scene.mjs <city> <its assets folder>        needs cwebp
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

// `copy` files go along as they are. `once` pictures are sent once, at full size; `twice` ones at half size first.
// `half` ones only get their half-size version here; the full one is among the copies.
// `later` pictures are only in the full pack. `clear` ones carry see-through parts. `rows` means the phone pictures are stored byte by byte in rows.
const CITIES = {
  "cape-town": {
    numbers: [["scene.bin.json", "first/scene.pack"]], meta: "scene.json",
    copy: { "first/low.png": "low.png", "full/glow.webp": "glow.webp", "first/light.webp": "light.webp", "first/shade.webp": "shade.webp", "first/ripple.webp": "ripple.webp", "first/cloud.webp": "cloud.webp" },
    once: ["far", "shore"], twice: ["mat", "base", "mid", "layers", "plants"], later: [], clear: ["mat", "layers", "plants"], rows: true,
  },
  sydney: { // its pictures are packed for the graphics chip while the page loads, so there are no phone versions here
    numbers: [["scene.bin.json", "first/scene.pack"]], meta: "scene.json",
    copy: { "first/col.webp": "col-s.webp", "first/rel.webp": "rel-s.webp", "first/far.webp": "far-s.webp", "first/plants.webp": "plants-s.webp", "full/col.webp": "col.webp", "full/rel.webp": "rel.webp", "full/far.webp": "far.webp", "full/plants.webp": "plants.webp", "full/glow.webp": "glow.webp",
      ...Object.fromEntries(["ao", "cloud", "green2", "light", "mat", "mid", "ripple", "road2", "shadow", "skylo", "sun2"].map((n) => [`first/${n}.webp`, `${n}.webp`])) },
    once: [], twice: [], later: [], clear: [], rows: false,
  },
  taj: { // packed for the graphics chip while the page loads, like Sydney
    numbers: [["scene.bin.json", "first/scene.pack"]], meta: "scene.json",
    copy: { "full/fine.webp": "fine.webp", "full/coarse.webp": "coarse.webp", "full/plants.webp": "plants.webp", "full/glow.webp": "glow.webp",
      ...Object.fromEntries(["light", "near", "nearsky", "shade", "mat", "base", "ripple", "cloud"].map((n) => [`first/${n}.webp`, `${n}.webp`])) },
    half: ["fine", "coarse", "plants"], once: [], twice: [], later: [], clear: ["plants"], rows: false,
  },
  rio: {
    numbers: [["rio.bin.json", "first/scene.pack"], ["rio2.bin.json", "first/more.pack"], ["night.bin.json", "full/night.pack"], ["plants3d.json", "full/plants3d.pack"]], meta: "rio.json",
    copy: { "first/ripple.webp": "ripple.webp", "first/cloud.webp": "cloud.webp" },
    once: ["far", "arch"], twice: ["mount", "city", "layers", "plants", "statue"], later: ["archn", "statuen", "glow", "leaf"], clear: ["plants", "leaf"], rows: false,
  },
};

const [name, from, ...flags] = process.argv.slice(2);
const city = CITIES[name];
if (!city || !from) throw new Error(`usage: pack-scene.mjs <${Object.keys(CITIES).join("|")}> <assets>`);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const to = flags.find((f) => f.startsWith("--to="))?.slice(5) ?? path.join(root, "public/cities", name);
fs.rmSync(to, { recursive: true, force: true });

const read = (n) => fs.readFileSync(path.join(from, n));
const write = (n, b) => { fs.mkdirSync(path.dirname(path.join(to, n)), { recursive: true }); fs.writeFileSync(path.join(to, n), b); };
const unzip = (n) => { const j = JSON.parse(read(n)); if (j.f || j.g) throw new Error(`${n} is stored scrambled; this script does not know how to undo that`); return zlib.gunzipSync(Buffer.from(j.z, "base64")); };
const zip = (b) => zlib.gzipSync(b, { level: 9 });

write("meta.json", read(city.meta));
for (const [n, out] of city.numbers) write(out, zip(unzip(n)));
if (fs.existsSync(path.join(from, "plants3d.json"))) { const { z, ...rest } = JSON.parse(read("plants3d.json")); write("full/plants3d.json", JSON.stringify(rest)); }
for (const [out, n] of Object.entries(city.copy)) write(out, read(n));

const dims = (n) => { const b = read(n), at = b.indexOf("VP8", 12), id = b.toString("latin1", 12, 16); // width and height straight from the file
  if (id === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (id === "VP8L") { const v = b.readUInt32LE(21); return [(v & 16383) + 1, ((v >> 14) & 16383) + 1]; }
  return [b.readUInt16LE(at + 14) & 16383, b.readUInt16LE(at + 16) & 16383]; };
// Halved by hand where the see-through channel holds something else (a mask, a shine): cwebp would blacken the colours under it.
const half = (n) => { const [w, h] = dims(`${n}.webp`), out = path.join(to, `first/${n}.webp`), file = path.join(from, `${n}.webp`), how = ["-quiet", "-exact", "-m", "6", "-q", "80", "-alpha_q", "100"];
  if (!city.clear.includes(n)) return execFileSync("cwebp", [...how, "-resize", String(w / 2), String(h / 2), file, "-o", out]);
  const pam = execFileSync("dwebp", ["-quiet", file, "-pam", "-o", "-"], { maxBuffer: 1e9 }), d = pam.subarray(pam.indexOf("ENDHDR\n") + 7), W = w / 2, H = h / 2, a = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) { const o = (y * 2 * w + x * 2) * 4 + c; a[(y * W + x) * 4 + c] = (d[o] + d[o + 4] + d[o + w * 4] + d[o + w * 4 + 4] + 2) >> 2; }
  const small = `${out}.pam`; fs.writeFileSync(small, Buffer.concat([Buffer.from(`P7\nWIDTH ${W}\nHEIGHT ${H}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`), a])); execFileSync("cwebp", [...how, small, "-o", out]); fs.rmSync(small); };
// The phone pictures already hold every smaller size inside, so the first pack just leaves the largest one out.
const turn = (d, k, back) => { const n = d.length / k, out = Buffer.alloc(d.length); for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { if (back) out[j * n + i] = d[i * k + j]; else out[i * k + j] = d[j * n + i]; } return out; };
const halve = (n) => { const u = unzip(`${n}.etc.json`), lv = u.readUInt32LE(12), top = u.readUInt32LE(16), k = city.clear.includes(n) ? 16 : 8, head = Buffer.alloc(16 + (lv - 1) * 4);
  head.writeUInt32LE(u.readUInt32LE(0) >> 1, 0); head.writeUInt32LE(u.readUInt32LE(4) >> 1, 4); head.writeUInt32LE(u.readUInt32LE(8), 8); head.writeUInt32LE(lv - 1, 12); u.copy(head, 16, 20, 16 + lv * 4);
  const body = u.subarray(16 + lv * 4); return Buffer.concat([head, city.rows ? turn(turn(body, k, false).subarray(top), k, true) : body.subarray(top)]); };
for (const n of city.half ?? []) half(n);
for (const n of city.once) { write(`first/${n}.webp`, read(`${n}.webp`)); write(`first/${n}.pack`, zip(unzip(`${n}.etc.json`))); }
for (const n of city.twice) { half(n); write(`first/${n}.pack`, zip(halve(n))); }
for (const n of [...city.twice, ...city.later]) { write(`full/${n}.webp`, read(`${n}.webp`)); write(`full/${n}.pack`, zip(unzip(`${n}.etc.json`))); }

const shared = (n) => !city.once.includes(n.split(".")[0]) && !city.twice.includes(n.split(".")[0]);
const size = (ok) => fs.readdirSync(path.join(to, "first")).filter(ok).reduce((s, n) => s + fs.statSync(path.join(to, "first", n)).size, 0) / 1e6;
console.log(name, "first, with compressed pictures", size((n) => shared(n) || n.endsWith(".pack")).toFixed(2), "MB; without", size((n) => shared(n) || n.endsWith(".webp")).toFixed(2), "MB");
