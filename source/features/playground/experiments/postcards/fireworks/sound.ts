import type { Cue } from "./show";

/** Low enough to be quick to make; nothing in a bang is higher than this. */
const RATE = 32_000;

type Voice = (time: number, noise: () => number) => number;

const hiss = () => Math.random() * 2 - 1;

/** The most milliseconds in one go that may be spent on this. */
const PATIENCE = 4;
const breathe = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * A sound worked out sample by sample, brought up to full loudness. It stops
 * every few milliseconds, so that the picture never has to wait for it.
 */
async function make(seconds: number, voice: Voice) {
  const buffer = new AudioBuffer({
    length: Math.ceil(seconds * RATE),
    sampleRate: RATE,
  });
  const data = buffer.getChannelData(0);
  let peak = 0;
  let began = performance.now();
  for (let i = 0; i < data.length; i++) {
    if (i % 512 === 0 && performance.now() - began > PATIENCE) {
      await breathe();
      began = performance.now();
    }
    data[i] = voice(i / RATE, hiss);
    peak = Math.max(peak, Math.abs(data[i]));
  }
  for (let i = 0; i < data.length; i++) data[i] /= peak || 1;
  return buffer;
}

/** Lets through what is lower than a pitch, which may change as it goes. */
function createMuffle() {
  let held = 0;
  let again = 0;
  return (value: number, pitch: number) => {
    const open = 1 - Math.exp((-2 * Math.PI * pitch) / RATE);
    held += (value - held) * open;
    again += (held - again) * open;
    return again;
  };
}

/** A shell opening: a crack, a thump in the chest, and a rolling end. */
function makeBoom(deep: number) {
  const body = createMuffle();
  const roll = createMuffle();
  let phase = 0;
  return make(2.6, (t, noise) => {
    phase += (2 * Math.PI * (34 + 62 * Math.exp(-t * 11)) * deep) / RATE;
    const thump = Math.sin(phase) * Math.exp(-t * 5.2) * 0.95;
    const n = noise();
    const burst =
      body(n, (170 + 2100 * Math.exp(-t * 16)) * deep) * Math.exp(-t * 6) * 3.4;
    const rumble = roll(n, 120 * deep) * 5 * t * Math.exp(-t * 2.6);
    const crack = n * Math.exp(-t * 170) * 0.55;
    return Math.tanh((thump + burst + rumble + crack) * 1.3);
  });
}

/** Hundreds of small snaps, thick at first and then thinning out. */
function makeCrackle() {
  let snap = 0;
  let last = 0;
  return make(1.9, (t, noise) => {
    const thick = Math.min(1, t * 5) * Math.max(0, 1 - t / 1.8) ** 1.4;
    if (Math.random() < (thick * 210) / RATE) snap = 0.3 + Math.random() * 0.7;
    snap *= 0.987;
    const n = noise() * snap;
    // Without the low end, so that it stays dry.
    const dry = n - last * 0.75;
    last = n;
    return dry;
  });
}

/** Out of its tube: a dull cough, and air going past. */
function makeLift() {
  const low = createMuffle();
  const air = createMuffle();
  return make(1.3, (t, noise) => {
    const n = noise();
    const cough = low(n, 160) * Math.exp(-t * 15) * 7;
    const past = air(n, 900 - 380 * t) * Math.min(1, t * 7) * Math.exp(-t * 3);
    return cough + past * 0.55;
  });
}

/** Some of them whistle on the way up. */
function makeWhistle() {
  let phase = 0;
  return make(1.5, (t, noise) => {
    const pitch = 2500 - 950 * t + 45 * Math.sin(t * 46);
    phase += (2 * Math.PI * pitch) / RATE;
    const swell = Math.min(1, t * 9) * Math.max(0, 1 - t / 1.45);
    return (Math.sin(phase) + noise() * 0.12) * swell;
  });
}

/** The bang coming back off the buildings. */
function makeCity() {
  const far = createMuffle();
  const walls = [0.11, 0.19, 0.31, 0.47, 0.72];
  return make(2.4, (t, noise) => {
    let slaps = 0;
    for (const wall of walls) {
      if (t >= wall) slaps += Math.exp((wall - t) * 60) * (1 - wall);
    }
    return far(noise(), 1300 - 420 * t) * (slaps * 1.6 + Math.exp(-t * 2.4));
  });
}

/** An echo has to be at the page's own rate. The browser sees to that, aside. */
function matchRate(buffer: AudioBuffer, rate: number) {
  const length = Math.ceil(buffer.duration * rate);
  const aside = new OfflineAudioContext(1, length, rate);
  const source = aside.createBufferSource();
  source.buffer = buffer;
  source.connect(aside.destination);
  source.start();
  return aside.startRendering();
}

const makeAll = async () => {
  const makers = {
    booms: [() => makeBoom(1), () => makeBoom(0.8), () => makeBoom(1.25)],
    crackles: [makeCrackle, makeCrackle],
    lifts: [makeLift],
    whistles: [makeWhistle],
    cities: [makeCity],
  };
  const made: Record<string, AudioBuffer[]> = {};
  for (const [name, all] of Object.entries(makers)) {
    made[name] = [];
    for (const maker of all) {
      made[name].push(await maker());
    }
  }
  return made as Record<keyof typeof makers, AudioBuffer[]>;
};

/** Where something is heard from. */
export interface Heard {
  /** Metres away, and from the left (-1) to the right (1). */
  distance: number;
  side: number;
  /** The distance this city's fireworks are usually watched from. */
  usual: number;
}

const FULL = 0.46;
/** More sounds than this at once are only noise, and work for nothing. */
const MOST = 40;
const pick = <T>(all: T[]) => all[Math.floor(Math.random() * all.length)];

/** The noise of it all, made from nothing but numbers. */
export async function createFireworksSound() {
  const sounds = await makeAll();
  let context: AudioContext | null = null;
  let out: GainNode | null = null;
  let echo: ConvolverNode | null = null;
  let playing = 0;

  const play = (
    buffer: AudioBuffer,
    loud: number,
    { distance, side, usual }: Heard,
    { speed = 1, isDull = false, after = 0 } = {}
  ) => {
    if (!context || !out || !echo || context.state !== "running") return;
    // The quiet ones give way first, so that every big bang is heard.
    if (playing >= (loud > 0.2 ? MOST : MOST / 2)) return;
    const near = Math.min(1.6, usual / Math.max(60, distance));
    const source = context.createBufferSource();
    source.buffer = buffer;
    playing++;
    source.onended = () => playing--;
    source.playbackRate.value = speed * (0.9 + Math.random() * 0.2);
    // The further off, the less of the sharp end is left.
    const air = context.createBiquadFilter();
    air.type = "lowpass";
    air.frequency.value = isDull ? 900 : 1200 + 5200 * Math.min(1, near);
    const pan = context.createStereoPanner();
    pan.pan.value = Math.max(-0.8, Math.min(0.8, side));
    const level = context.createGain();
    level.gain.value = loud * near;
    source.connect(air).connect(pan).connect(level);
    level.connect(out);
    level.connect(echo);
    // Right with the light. The true wait makes it anyone's guess which was which.
    source.start(context.currentTime + after);
  };

  const handleHide = () => {
    if (document.hidden) void context?.suspend();
    else void context?.resume();
  };

  return {
    /** Browsers only allow sound from inside a press, so this goes there. */
    wake() {
      if (!context) {
        context = new AudioContext({ latencyHint: "interactive" });
        const limit = context.createDynamicsCompressor();
        limit.threshold.value = -16;
        limit.ratio.value = 7;
        limit.attack.value = 0.002;
        limit.release.value = 0.22;
        out = context.createGain();
        const room = context.createConvolver();
        echo = room;
        // Silent until it is ready, which is before anything has gone off.
        void matchRate(sounds.cities[0], context.sampleRate).then((buffer) => {
          room.buffer = buffer;
        });
        const back = context.createGain();
        back.gain.value = 0.5;
        echo.connect(back).connect(limit);
        // A limiter makes up for what it takes away, a little too well.
        const spare = context.createGain();
        spare.gain.value = 0.8;
        out.connect(limit).connect(spare).connect(context.destination);
        document.addEventListener("visibilitychange", handleHide);
      }
      out!.gain.cancelScheduledValues(context.currentTime);
      out!.gain.setValueAtTime(FULL, context.currentTime);
      void context.resume();
    },
    launch(cue: Cue, heard: Heard) {
      const big = Math.min(1, cue.size / 90);
      play(pick(sounds.lifts), 0.1 + 0.16 * big, heard, {
        speed: 1.25 - big * 0.4,
      });
      if (Math.random() < 0.14) play(pick(sounds.whistles), 0.045, heard);
    },
    open(cue: Cue, heard: Heard) {
      if (cue.kind === "fall") return;
      const big = Math.min(1.4, cue.size / 90);
      if (cue.kind === "mine") {
        play(pick(sounds.lifts), 0.34, heard, { speed: 0.8 });
        play(pick(sounds.crackles), 0.05, heard, { after: 0.1 });
        return;
      }
      const isSalute = cue.kind === "salute";
      const loud = isSalute ? 0.5 : 0.22 + 0.4 * big;
      play(pick(sounds.booms), loud, heard, {
        speed: isSalute ? 1.5 : 1.35 - 0.45 * Math.min(1, big),
      });
      if (cue.kind === "crackle") {
        play(pick(sounds.crackles), 0.2, heard, { after: cue.life * 0.4 });
      }
      if (cue.kind === "chrysanthemum" || cue.kind === "willow") {
        play(pick(sounds.crackles), 0.045, heard, { after: cue.life * 0.5 });
      }
    },
    /** Dies away with the light. */
    hush() {
      if (!context || !out) return;
      out.gain.setTargetAtTime(0, context.currentTime, 0.35);
    },
    dispose() {
      document.removeEventListener("visibilitychange", handleHide);
      void context?.close();
      context = null;
    },
  };
}

export type FireworksSound = Awaited<ReturnType<typeof createFireworksSound>>;
