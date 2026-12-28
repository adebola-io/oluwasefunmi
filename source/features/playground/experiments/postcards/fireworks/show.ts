import type { Place } from "../cities/city";

/** The numbers are the ones the shader knows them by. */
export const KINDS = {
  /** A round flower that changes colour halfway. */
  peony: 0,
  /** The same, drawn in long lines, and it glitters as it goes out. */
  chrysanthemum: 1,
  /** Gold that hangs and drips down the sky. */
  willow: 2,
  ring: 3,
  /** A few thick arms. */
  palm: 4,
  /** Goes out in hundreds of small white flashes. */
  crackle: 5,
  /** Pours down from a line between two spots, for as long as it lasts. */
  fall: 6,
  /** Everything at once out of a tube on the ground, one way. */
  mine: 7,
  /** Barely a shell: a flash, a bang and a little silver. */
  salute: 8,
} as const;

export type Kind = keyof typeof KINDS;
/** The kinds that are shot, rather than left to burn where they stand. */
export type Shot = Exclude<Kind, "fall">;

/** How long each burns once it opens, in seconds. */
const LIFE: Record<Shot, number> = {
  peony: 1.9,
  chrysanthemum: 2.7,
  willow: 4.6,
  ring: 2.1,
  palm: 3,
  crackle: 2.8,
  mine: 1.8,
  salute: 0.7,
};

type Range = [low: number, high: number];

/** A standing wheel, shot from all round its rim, and always outwards. */
interface Wheel {
  hub: Place;
  radius: number;
  facing: [east: number, north: number];
}

interface View {
  eye: Place;
  target: Place;
}

/** One place that fireworks are shot from, and what goes up there. */
export interface Source {
  /**
   * Where they are lit: solid ground, a quay or a flat roof, and never water,
   * since there are no boats here to shoot from. The spots and their heights
   * are read off the city's own model.
   */
  spots?: Place[];
  /** Or anywhere on a line between two, such as along a bridge. */
  along?: [Place, Place];
  wheel?: Wheel;
  /** Anywhere this far around that, in metres. */
  around?: number;
  /**
   * Which way it is shot, in metres away from straight up. Shells lean that
   * far by the time they open; mines are thrown that way.
   */
  aim?: Place;
  /** How far any of them may stray from that. */
  stray?: number;
  /** How high shells open, in metres above the water. */
  heights: Range;
  /** How wide they open, from the middle, in metres. */
  sizes: Range;
  /** What goes up, and how often against the rest. */
  shots: Partial<Record<Shot, number>>;
  colours: string[];
  /** Seconds from one to the next, on average. They keep no time. */
  every: number;
  /** How many go in one quick run. */
  runs?: Range;
  /** When it is in use, as shares of the show. */
  during?: Range;
}

/** Fire that hangs from a line between two spots and pours for a while. */
export interface Fall {
  from: Place;
  to: Place;
  /** How far down it goes, in metres. */
  drop: number;
  during: Range;
}

/** What one city's fireworks are like. */
export interface FireworksPlan {
  /** Where they are best watched from. */
  view: View;
  seconds: number;
  sources: Source[];
  falls?: Fall[];
  /**
   * How busy it is from beginning to end, against the average. The usual show
   * opens loud, takes a breath and then builds.
   */
  pace?: number[];
  /** How far the light of a burst reaches, in metres. */
  reach: number;
  /** Whether the sea or a river lies at height 0, to glitter in. */
  isByWater: boolean;
}

export interface Cue {
  kind: Kind;
  /** When it opens or starts, and how long it climbs before that. */
  opens: number;
  climbs: number;
  life: number;
  from: Place;
  at: Place;
  size: number;
  inks: [string, string];
  /** How much of a full shell it is, from 0 to 1. */
  fullness: number;
}

// What the burning metals really look like.
export const INK = {
  gold: "#ffb04a",
  amber: "#ff8a2b",
  ember: "#ff5a1f",
  silver: "#eef3ff",
  white: "#fff4e2",
  red: "#ff3528",
  green: "#3cf06a",
  blue: "#3f6bff",
  violet: "#a44dff",
  yellow: "#ffd83a",
  pink: "#ff5c9d",
  aqua: "#4fe3e0",
};

const GRAVITY = 9.8;
const LONGEST_CLIMB = 2.6;
const USUAL_PACE = [1.5, 0.8, 0.7, 0.9, 1.1, 0.9, 1.4, 2.4, 3.4];

/**
 * Writes a city's show. Nothing in it is laid out: every source goes off in its
 * own time, wherever it happens to, and only the pace is given.
 */
export function composeShow(plan: FireworksPlan, dice: () => number): Cue[] {
  const { seconds, sources, falls = [], pace = USUAL_PACE } = plan;
  const cues: Cue[] = [];
  const between = ([low, high]: Range) => low + (high - low) * dice();
  // More often near 0 than far away from it.
  const stray = () => dice() + dice() + dice() - 1.5;

  const readPace = (time: number) => {
    const at = Math.min(0.999, time / seconds) * (pace.length - 1);
    const i = Math.floor(at);
    return pace[i] + (pace[i + 1] - pace[i]) * (at - i);
  };

  const pick = (shots: Source["shots"]) => {
    const all = Object.entries(shots) as [Shot, number][];
    let left = dice() * all.reduce((sum, [, often]) => sum + often, 0);
    return (all.find(([, often]) => (left -= often) <= 0) ?? all[0])[0];
  };

  /** Where one is shot from, and which way that place points. */
  const findPlace = (source: Source) => {
    const { spots, along, wheel, around = 0, aim = [0, 0, 0] } = source;
    if (wheel) {
      // All of the rim but the lowest part, which hangs over whatever is below.
      const turn = (dice() * 1.4 - 0.2) * Math.PI;
      const [x, y] = wheel.facing;
      const out = [Math.cos(turn) * -y, Math.cos(turn) * x, Math.sin(turn)];
      return {
        spot: wheel.hub.map((v, i) => v + out[i] * wheel.radius),
        aim: out.map((v, i) => v * 30 + aim[i]),
      };
    }
    const share = dice();
    const spot = along
      ? along[0].map((start, i) => start + (along[1][i] - start) * share)
      : [...spots![Math.floor(share * spots!.length)]];
    const turn = dice() * Math.PI * 2;
    const away = Math.sqrt(dice()) * around;
    spot[0] += Math.cos(turn) * away;
    spot[1] += Math.sin(turn) * away;
    return { spot, aim: [...aim] };
  };

  const shoot = (source: Source, time: number, kind: Shot, first: string) => {
    const { colours, heights, sizes, stray: far = 25 } = source;
    const { spot, aim } = findPlace(source);
    const lean = aim.map((v) => v + stray() * far);
    const isMine = kind === "mine";
    const isGold = kind === "willow" || kind === "palm";
    const second = colours[Math.floor(dice() * colours.length)];
    const up = isMine ? spot[2] : Math.max(spot[2] + 15, between(heights));
    // As long as it takes to be thrown that high, but nobody waits that long.
    const rise = Math.sqrt((2 * (up - spot[2])) / GRAVITY);
    const climbs = isMine
      ? 0
      : Math.min(LONGEST_CLIMB, rise * 0.36) + 0.25 * dice();
    const from = isMine ? [lean[0], lean[1], Math.max(lean[2], 8)] : spot;
    const at = isMine ? spot : [spot[0] + lean[0], spot[1] + lean[1], up];
    cues.push({
      kind,
      opens: time + climbs,
      climbs,
      life: LIFE[kind] * (0.85 + 0.3 * dice()),
      from: from as Place,
      at: at as Place,
      size: between(sizes) * (kind === "willow" ? 1.25 : 1),
      inks: isGold ? [INK.gold, INK.ember] : [first, second],
      fullness: 0.55 + 0.45 * dice(),
    });
  };

  for (const source of sources) {
    const { colours, every, runs = [1, 1], during = [0, 1] } = source;
    const [starts, stops] = during.map((share) => share * seconds);
    let time = starts + dice() * every * 0.5;
    while (time < stops) {
      const kind = pick(source.shots);
      const colour = colours[Math.floor(dice() * colours.length)];
      const many = Math.round(between(runs));
      for (let i = 0; i < many; i++) {
        shoot(source, time, kind, colour);
        time += 0.05 + dice() * 0.28;
      }
      // Like rain: no two waits are the same, and some are none at all.
      time += (-Math.log(1 - dice() * 0.98) * every) / readPace(time);
    }
  }

  for (const { from, to, drop, during } of falls) {
    const [starts, stops] = during.map((share) => share * seconds);
    cues.push({
      kind: "fall",
      opens: starts + dice(),
      climbs: 0,
      life: stops - starts,
      from: to,
      at: from,
      size: drop,
      inks: [INK.gold, INK.silver],
      fullness: 1,
    });
  }

  return cues.sort((a, b) => a.opens - a.climbs - (b.opens - b.climbs));
}
