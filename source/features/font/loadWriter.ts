import type { BusayomiWriterApi } from "@/vendor/busayomi-writer.js";

let writer: Promise<BusayomiWriterApi | undefined> | undefined;

/**
 * The writer is browser-only (it reads `self`), so load it on demand. It's a
 * UMD script: the production build wraps it as CommonJS and hands it back as
 * the default export, while the dev server runs it as a plain script that
 * sets a global. Accept either. If the script fails to load, this resolves to
 * `undefined` and callers show plain text in the font instead.
 */
export function loadWriter() {
  writer ??= import("@/vendor/busayomi-writer.js")
    .then((module) => {
      return module.default ?? globalThis.BusayomiWriter;
    })
    .catch(() => {
      return undefined;
    });
  return writer;
}

/** The pen colour, read from the theme so the writing matches the page text. */
export function penColor() {
  const root = getComputedStyle(document.documentElement);
  return root.getPropertyValue("--text-primary").trim();
}
