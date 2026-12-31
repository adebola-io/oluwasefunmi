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
export type ShellKind = Exclude<Kind, "fall">;

/** How long each burns once it opens, in seconds. */
const LIFE: Record<ShellKind, number> = {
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
  shots: Partial<Record<ShellKind, number>>;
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

/** What whoever is watching can see just now. */
export interface Sight {
  /** Whether something shot from one place to the other opens in the picture. */
  sees(from: Place, at: Place): boolean;
  /** The widest a shell may open there without filling the picture. */
  widest(place: Place): number;
}

/** One shot in the show. Where it goes up is only settled when it does. */
export interface Shot {
  starts: number;
  /** Nothing, if it would go up where nobody is looking. */
  light(sight: Sight): Cue | null;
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
/** How many times over everything goes up, against what the plans say. */
const PLENTY = 8;
/** How many places are looked at before giving up on being seen. */
const TRIES = 60;
/**
 * Of those that nobody would see, this share goes up all the same. With none in
 * sight for some seconds, as when looking closely at a building, it is most of
 * them: the show is still on, and is heard and lights up the walls.
 */
const UNSEEN = 0.12;
const UNSEEN_UP_CLOSE = 0.6;
const LONG_UNSEEN = 3;
/** The smallest that is worth sending up, in metres. */
const SMALLEST = 7;
const USUAL_PACE = [1.8, 1, 0.9, 1.1, 1.3, 1.1, 1.6, 2.2, 2.6];

/**
 * Writes a city's show. Nothing in it is laid out: every source goes off in its
 * own time, wherever it happens to, and only the pace is given. The camera is
 * never moved for it, so shells look for a place in the picture instead.
 */
export function composeShow(plan: FireworksPlan, dice: () => number): Shot[] {
  const { seconds, sources, falls = [], pace = USUAL_PACE } = plan;
  const show: Shot[] = [];
  let lastSeen = 0;
  const between = ([low, high]: Range) => low + (high - low) * dice();
  // More often near 0 than far away from it.
  const stray = () => dice() + dice() + dice() - 1.5;

  const readPace = (time: number) => {
    const at = Math.min(0.999, time / seconds) * (pace.length - 1);
    const i = Math.floor(at);
    return pace[i] + (pace[i + 1] - pace[i]) * (at - i);
  };

  const pick = (shots: Source["shots"]) => {
    const all = Object.entries(shots) as [ShellKind, number][];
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

  /** One way it could go: from where, which way, and where it opens. */
  const plot = (source: Source, isMine: boolean, tried = 0) => {
    const { stray: far = 25 } = source;
    // With little sky in the picture, lower and lower ones will have to do.
    const [low, high] = source.heights;
    const share = 1 - tried / TRIES;
    const heights: Range = [
      low * (0.4 + 0.6 * share),
      low + (high - low) * share,
    ];
    const { spot, aim } = findPlace(source);
    const lean = aim.map((v) => v + stray() * far);
    const up = Math.max(spot[2] + 15, between(heights));
    // What opens low has not had the time to drift far.
    const drift = Math.min(1, (up - spot[2]) / 120);
    const opens = [spot[0] + lean[0] * drift, spot[1] + lean[1] * drift, up];
    const from = spot as Place;
    return { from, lean, at: isMine ? from : (opens as Place) };
  };

  const shoot = (
    source: Source,
    starts: number,
    kind: ShellKind,
    first: string
  ) => {
    const { colours, sizes } = source;
    const isMine = kind === "mine";
    const isGold = kind === "willow" || kind === "palm";
    const second = colours[Math.floor(dice() * colours.length)];
    const light = ({ sees, widest }: Sight): Cue | null => {
      let way = plot(source, isMine);
      for (let i = 0; i < TRIES && !sees(way.from, way.at); i++) {
        way = plot(source, isMine, i);
      }
      const { from, lean, at } = way;
      if (sees(from, at)) lastSeen = starts;
      else {
        const isUpClose = starts - lastSeen > LONG_UNSEEN;
        if (dice() > (isUpClose ? UNSEEN_UP_CLOSE : UNSEEN)) return null;
      }
      const climb = at[2] - from[2];
      // As long as it takes to be thrown that high, but nobody waits that long.
      const rise = Math.sqrt((2 * climb) / GRAVITY);
      const climbs = isMine
        ? 0
        : Math.min(LONGEST_CLIMB, rise * 0.36) + 0.25 * dice();
      const thrown = [lean[0], lean[1], Math.max(lean[2], 8)] as Place;
      const wide = between(sizes) * (kind === "willow" ? 1.25 : 1);
      // One that opens low is a small one, or it would reach the ground.
      const room = isMine
        ? widest(at) * 1.5
        : Math.min(widest(at), climb * 0.95);
      return {
        kind,
        opens: starts + climbs,
        climbs,
        life: LIFE[kind] * (0.85 + 0.3 * dice()),
        from: isMine ? thrown : from,
        at,
        size: Math.max(SMALLEST, Math.min(wide, room * (0.7 + 0.3 * dice()))),
        inks: isGold ? [INK.gold, INK.ember] : [first, second],
        fullness: 0.55 + 0.45 * dice(),
      };
    };
    show.push({ starts, light });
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
        time += 0.03 + dice() * 0.12;
      }
      // Like rain: no two waits are the same, and some are none at all.
      time += (-Math.log(1 - dice() * 0.98) * every) / readPace(time) / PLENTY;
    }
  }

  for (const { from, to, drop, during } of falls) {
    const opens = during[0] * seconds + dice();
    const cue: Cue = {
      kind: "fall",
      opens,
      climbs: 0,
      life: (during[1] - during[0]) * seconds,
      from: to,
      at: from,
      size: drop,
      inks: [INK.gold, INK.silver],
      fullness: 1,
    };
    show.push({ starts: opens, light: () => cue });
  }

  return show.sort((a, b) => a.starts - b.starts);
}
