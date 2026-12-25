interface EdgeOptions {
  width: number;
  height: number;
  /** Where its corner lies, across and down. */
  offset?: number;
  /** Every number gives its own edge, always the same one. */
  seed: number;
  /** How wide and how deep the teeth are, in pixels. */
  tooth: number;
  depth: number;
}

/** A repeatable row of numbers from 0 to 1, so an edge never changes. */
function createRandom(seed: number) {
  let state = seed * 7919 + 17;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/**
 * The outline of a sheet with a soft serrated edge. The teeth are slightly
 * uneven, as if cut by hand: no two are the same width or depth. For a
 * CSS `path()`, in pixels.
 */
export function deckleEdge(options: EdgeOptions) {
  const { width, height, offset = 0, seed, tooth, depth } = options;
  const random = createRandom(seed);
  const corner = tooth * 0.45;
  // Each side: where it starts, which way it runs, and how long it is.
  const sides = [
    [0, 0, 1, 0, width],
    [width, 0, 0, 1, height],
    [width, height, -1, 0, width],
    [0, height, 0, -1, height],
  ];
  let outline = "";

  for (const [startX, startY, alongX, alongY, length] of sides) {
    /** A point some way along the side, and some way into the sheet. */
    const at = (along: number, into: number) => {
      const x = offset + startX + alongX * along - alongY * into;
      const y = offset + startY + alongY * along + alongX * into;
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    };
    const run = length - 2 * corner;
    const count = Math.round(run / tooth);
    const crest = (i: number) => {
      const shift = i > 0 && i < count ? (random() - 0.5) * 0.44 : 0;
      return corner + ((i + shift) / count) * run;
    };

    outline += outline ? ` ${at(corner, 0)}` : `M${at(corner, 0)}`;
    let from = crest(0);
    for (let i = 1; i <= count; i++) {
      const to = crest(i);
      const middle = from + (to - from) * (0.4 + random() * 0.2);
      const into = depth * (0.65 + random() * 0.7);
      const before = (middle - from) / 2;
      const after = (to - middle) / 2;
      outline += `C${at(from + before, 0)} ${at(middle - before * 0.7, into)} ${at(middle, into)}`;
      outline += `S${at(to - after, 0)} ${at(to, 0)}`;
      from = to;
    }
    // Round the corner, into the next side.
    outline += `Q${at(length, 0)}`;
  }

  const start = `${(offset + corner).toFixed(1)} ${offset.toFixed(1)}`;
  return `${outline} ${start}Z`;
}
