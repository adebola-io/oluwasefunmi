import * as THREE from "three";
import { firelight, FIRES } from "../cities/firelight";
import type { Place } from "../cities/city";
import {
  GLINTS,
  glintF,
  glintV,
  glowF,
  glowV,
  PUFFS,
  SHELLS,
  streakF,
  streakV,
} from "./glsl";
import {
  composeShow,
  type Cue,
  type FireworksPlan,
  KINDS,
  type Shot,
  type Sight,
} from "./show";

const FADE_SECONDS = 0.9;
/** What has poured out goes on falling for a moment. */
const LAST_DROPS = 2.6;
/** Light nobody would miss, on the water or on a wall. */
const FAINT = 0.03;
/** The fewest sparks that still make a flower, for one far away. */
const FEWEST = 34;
const ARMS_OF_A_PALM = 52;
/** How far to the sides, down and up from the middle counts as in the picture. */
const PICTURE = { side: 0.96, down: -0.55, up: 1.02 };
/** Closer than this, in metres, is too close. */
const TOO_CLOSE = 90;
/** How many of the fullest shells' sparks can be in the air together. */
const CROWD = 60;

export interface FireworksOptions {
  plan: FireworksPlan;
  /** How much a frame may cost, from 0 to 1. */
  richness: number;
  dice?: () => number;
  /** Told about every shell as it goes up and as it opens. */
  onLaunch?: (cue: Cue) => void;
  onOpen?: (cue: Cue) => void;
}

interface Burning {
  cue: Cue;
  hasOpened: boolean;
  sparks: number;
}

const list = <T>(length: number, make: () => T) => Array.from({ length }, make);

// The city goes east, north and up; the page's scene is up in the middle.
const put = (vector: THREE.Vector4, [east, north, up]: Place) => {
  vector.x = east;
  vector.y = up;
  vector.z = -north;
};

/**
 * A strip for a spark and its trail in so many pieces, and room for as many
 * sparks as can ever be in the air. Only the ones that are get drawn.
 */
function createStreaks(joints: number, most: number) {
  const geometry = new THREE.InstancedBufferGeometry();
  // Closer together near the spark, where the trail bends and shines most.
  const along = [
    -1,
    ...Array.from({ length: joints + 1 }, (_, i) => (i / joints) ** 1.4),
  ];
  const strip = along.flatMap((at) => [-1, at, 0, 1, at, 0]);
  const corners = along
    .slice(1)
    .flatMap((_, i) => [0, 1, 2, 1, 3, 2].map((corner) => corner + i * 2));
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(strip, 3));
  geometry.setIndex(corners);
  const sparks = new THREE.InstancedBufferAttribute(
    new Float32Array(most * 3),
    3
  );
  sparks.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("aSpark", sparks);
  geometry.instanceCount = 0;
  return { geometry, sparks };
}

/**
 * As many eight-sided discs as asked for, each knowing its own number. Squares
 * would have the chip work on corners that stay empty.
 */
function createDiscs(count: number) {
  const geometry = new THREE.InstancedBufferGeometry();
  const reach = 1 / Math.cos(Math.PI / 8);
  const rim = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).flatMap(
    (turn) => [Math.cos(turn) * reach, Math.sin(turn) * reach, 0]
  );
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(rim, 3));
  geometry.setIndex([1, 2, 3, 4, 5, 6].flatMap((i) => [0, i, i + 1]));
  const slots = Float32Array.from({ length: count }, (_, i) => i);
  geometry.setAttribute("aSlot", new THREE.InstancedBufferAttribute(slots, 1));
  geometry.instanceCount = count;
  return geometry;
}

/**
 * Light on light. What leaves its own alpha at 0 only ever adds, and nothing
 * makes the canvas any less solid than it is.
 */
const GLOWING = {
  glslVersion: THREE.GLSL3,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
} as const;

/**
 * One city's fireworks, from the first shell to the last ember. Where every
 * spark is follows from the time alone, so the graphics chip does the work and
 * a slow frame never sends anything off course.
 */
export function createFireworks(options: FireworksOptions) {
  const { plan, richness, dice = Math.random, onLaunch, onOpen } = options;
  const { reach } = plan;
  /** For one that fills the sky. */
  const fullest = Math.round(THREE.MathUtils.lerp(80, 190, richness));
  const crowd = fullest * CROWD;
  const blow = dice() * Math.PI * 2;

  /** What the chip needs to know of each shell, as a row of five numbers of four. */
  const sky = {
    from: list(SHELLS, () => new THREE.Vector4()),
    at: list(SHELLS, () => new THREE.Vector4(0, 0, 0, -99)),
    how: list(SHELLS, () => new THREE.Vector4(1, 1, 0, 0)),
    ink: list(SHELLS, () => new THREE.Vector4()),
    ink2: list(SHELLS, () => new THREE.Vector4()),
  };
  const columns = Object.values(sky);
  const table = new Float32Array(SHELLS * columns.length * 4);
  const shells = new THREE.DataTexture(
    table,
    columns.length,
    SHELLS,
    THREE.RGBAFormat,
    THREE.FloatType
  );

  const uniforms = {
    uShells: { value: shells },
    uWind: {
      value: new THREE.Vector2(Math.cos(blow), Math.sin(blow)).multiplyScalar(
        1.5 + dice() * 2
      ),
    },
    uPuff: { value: list(PUFFS, () => new THREE.Vector4(0, 0, 0, -1)) },
    uPuffHow: { value: list(PUFFS, () => new THREE.Vector2()) },
    uPixels: { value: 500 },
    uPixelsHigh: { value: 1000 },
    uAspect: { value: 1 },
    uTime: { value: 0 },
    uFade: { value: 1 },
    uGain: { value: 1 },
    uReach: { value: reach },
    uEye: { value: new THREE.Vector3() },
    uGlint: { value: list(GLINTS, () => new THREE.Vector4()) },
    uGlintInk: { value: list(GLINTS, () => new THREE.Vector3()) },
  };
  const glowing = (vertexShader: string, fragmentShader: string) =>
    new THREE.ShaderMaterial({
      ...GLOWING,
      vertexShader,
      fragmentShader,
      uniforms,
    });

  const group = new THREE.Group();
  const add = (mesh: THREE.Mesh, order: number) => {
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    group.add(mesh);
  };
  const { geometry: streaks, sparks } = createStreaks(
    Math.round(THREE.MathUtils.lerp(3, 6, richness)),
    crowd + SHELLS * (FEWEST + 1)
  );
  add(new THREE.Mesh(createDiscs(PUFFS + SHELLS), glowing(glowV, glowF)), 100);
  add(new THREE.Mesh(streaks, glowing(streakV, streakF)), 101);
  const water = plan.isByWater
    ? new THREE.Mesh(
        new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2),
        glowing(glintV, glintF)
      )
    : null;
  if (water) {
    water.position.y = 0.12;
    add(water, 99);
  }

  let shots: Shot[] = [];
  let next = 0;
  let clock = 0;
  let puff = 0;
  let isEnding = false;
  const burning = list<Burning | null>(SHELLS, () => null);
  const size = new THREE.Vector2();
  const ink = new THREE.Color();

  const spot = new THREE.Vector3();
  const lens = new THREE.Matrix4();
  /** What half the picture's narrow side covers, at one metre away. */
  let narrow = 0.2;
  const awayFrom = ([east, north, up]: Place) =>
    spot.set(east, up, -north).distanceTo(uniforms.uEye.value);
  const sight: Sight = {
    sees(from, at) {
      if (awayFrom(from) < TOO_CLOSE || awayFrom(at) < TOO_CLOSE) return false;
      const { x, y, z } = spot.applyMatrix4(lens);
      const { side, down, up } = PICTURE;
      return Math.abs(x) < side && y > down && y < up && z < 1;
    },
    widest: (place) => awayFrom(place) * narrow * 0.85,
  };

  const paint = (vector: THREE.Vector4, colour: string) => {
    // Kept as written: these are added to the finished picture.
    ink.setStyle(colour, THREE.LinearSRGBColorSpace);
    vector.set(ink.r, ink.g, ink.b, 0);
  };

  /** When the sky is as full as it gets, nobody will miss a shell. */
  const findRoom = (cue: Cue) => {
    const free = burning.indexOf(null);
    if (free >= 0 || cue.kind !== "fall") return free;
    // What burns for long gets the place of the one that is nearest its end.
    const left = burning.map((shell) =>
      shell && shell.cue.kind !== "fall"
        ? shell.cue.opens + shell.cue.life
        : Infinity
    );
    return left.indexOf(Math.min(...left));
  };

  /**
   * Sparks for how big a shell looks from here: a far one needs only a few. In
   * a crowded sky they share what is left, and nobody can count them.
   */
  const countSparks = ({ kind, size, at, fullness }: Cue) => {
    if (kind === "fall") return fullest;
    const looks =
      (size * uniforms.uPixels.value) /
      awayFrom(at) /
      uniforms.uPixelsHigh.value;
    const share = Math.min(1, 0.25 + looks * 5.5);
    const most = kind === "palm" ? Math.min(fullest, ARMS_OF_A_PALM) : fullest;
    const flying = burning.reduce(
      (sum, shell) => sum + (shell?.sparks ?? 0),
      0
    );
    const left = (crowd - flying) * 0.12;
    return Math.round(
      Math.max(FEWEST, Math.min(most * share * fullness, left))
    );
  };

  /** Writes down every spark in the air, so that only those are drawn. */
  const count = () => {
    const values = sparks.array as Float32Array;
    let at = 0;
    burning.forEach((shell, slot) => {
      if (!shell) return;
      // The first is the way it came. There is none for what never climbed.
      const first = shell.cue.climbs ? -1 : 0;
      for (let i = first; i < shell.sparks; i++) {
        values[at++] = slot;
        values[at++] = (i + 0.5) / shell.sparks;
        values[at++] = i;
      }
    });
    streaks.instanceCount = at / 3;
    sparks.clearUpdateRanges();
    sparks.addUpdateRange(0, at);
    sparks.needsUpdate = true;
  };

  const light = (cue: Cue) => {
    const slot = findRoom(cue);
    if (slot < 0) return;
    burning[slot] = { cue, hasOpened: false, sparks: countSparks(cue) };
    put(sky.from[slot], cue.from);
    sky.from[slot].w = cue.climbs;
    put(sky.at[slot], cue.at);
    sky.how[slot].set(cue.size, cue.life, KINDS[cue.kind], dice());
    paint(sky.ink[slot], cue.inks[0]);
    paint(sky.ink2[slot], cue.inks[1]);
    if (cue.climbs) onLaunch?.(cue);
  };

  const leaveSmoke = (cue: Cue) => {
    // The oldest cloud makes room, but not while it is still thick.
    const oldest = uniforms.uPuff.value[(puff + 1) % PUFFS].w;
    if (oldest >= 0 && oldest < 5) return;
    puff = (puff + 1) % PUFFS;
    put(uniforms.uPuff.value[puff], cue.at);
    uniforms.uPuff.value[puff].w = 0;
    uniforms.uPuffHow.value[puff].set(cue.size, dice());
  };

  /** How bright a shell shines on what is round it, this long after opening. */
  const shine = (cue: Cue, age: number) => {
    if (age < 0) return 0;
    if (cue.kind === "fall") {
      return 0.14 * Math.min(1, age, Math.max(0, cue.life - age));
    }
    const flash = Math.exp(-age * 5) * (cue.kind === "salute" ? 2 : 1.2);
    const glow = Math.max(0, 1 - age / cue.life) ** 1.5 * 0.7;
    // A rocket from someone's yard does not light up a landmark.
    return (flash + glow) * Math.min(1.3, cue.size / (reach * 0.3));
  };

  /** The brightest bursts, the first one first. Kept, to leave no litter. */
  const brightest = list(GLINTS, () => ({ slot: -1, power: 0 }));

  const rank = (slot: number, power: number) => {
    let at = GLINTS;
    while (at > 0 && brightest[at - 1].power < power) at--;
    if (at === GLINTS) return;
    const last = brightest.pop()!;
    last.slot = slot;
    last.power = power;
    brightest.splice(at, 0, last);
  };

  /** Hands the brightest bursts to the city, the water and the smoke. */
  const shed = () => {
    let glare = 0;
    for (const place of brightest) place.power = 0;
    for (let slot = 0; slot < SHELLS; slot++) {
      const shell = burning[slot];
      if (!shell) continue;
      const shone = shine(shell.cue, sky.at[slot].w);
      const power = shone * uniforms.uFade.value;
      glare += power;
      if (power > FAINT) rank(slot, power);
    }
    // Eyes get used to the light, so many at once do not go plain white.
    const gain = 1.15 / Math.sqrt(1 + Math.max(0, glare - 0.8) * 0.16);
    const change = gain - uniforms.uGain.value;
    // They close quicker than they open again.
    uniforms.uGain.value += change * (change < 0 ? 0.6 : 0.12);
    brightest.forEach(({ slot, power }, i) => {
      const glint = uniforms.uGlint.value[i];
      const glintInk = uniforms.uGlintInk.value[i];
      if (power) {
        glint.copy(sky.at[slot]);
        const { x, y, z } = sky.ink[slot];
        glintInk.set(x, y, z);
      }
      glint.w = power;
      if (i >= FIRES) return;
      // The city's own shaders go by east, north and up.
      const near = power ? 1 / (reach * reach) : 0;
      firelight.uFire.value[i].set(glint.x, -glint.z, glint.y, near);
      firelight.uFireInk.value[i].copy(glintInk).multiplyScalar(power * 2.8);
    });
    if (water) water.visible = brightest[0].power > 0;
  };

  const tick = (seconds: number) => {
    clock += seconds;
    uniforms.uTime.value = clock;
    if (isEnding) {
      const left = uniforms.uFade.value - seconds / FADE_SECONDS;
      uniforms.uFade.value = Math.max(0, left);
    }
    let hasChanged = false;
    while (!isEnding && next < shots.length && shots[next].starts <= clock) {
      const cue = shots[next++].light(sight);
      if (!cue) continue;
      light(cue);
      hasChanged = true;
    }
    for (const cloud of uniforms.uPuff.value) {
      if (cloud.w >= 0) cloud.w += seconds;
    }
    burning.forEach((shell, slot) => {
      if (!shell) return;
      const { cue } = shell;
      const age = clock - cue.opens;
      sky.at[slot].w = age;
      if (age >= 0 && !shell.hasOpened) {
        shell.hasOpened = true;
        if (cue.kind !== "fall" && cue.kind !== "mine") leaveSmoke(cue);
        if (!isEnding) onOpen?.(cue);
      }
      if (age > cue.life + (cue.kind === "fall" ? LAST_DROPS : 0)) {
        burning[slot] = null;
        sky.at[slot].w = -99;
        hasChanged = true;
      }
    });
    if (hasChanged) count();
    columns.forEach((column, i) =>
      column.forEach((row, slot) =>
        row.toArray(table, (slot * columns.length + i) * 4)
      )
    );
    shells.needsUpdate = true;
    shed();
  };

  return {
    group,
    /** Begins the show, after some seconds of quiet. */
    start(quiet: number) {
      shots = composeShow(plan, dice);
      next = 0;
      clock = -quiet;
      isEnding = false;
      uniforms.uFade.value = 1;
      burning.fill(null);
      for (const shell of sky.at) shell.w = -99;
      for (const cloud of uniforms.uPuff.value) cloud.w = -1;
      count();
    },
    /** No more go up, and what is still burning fades. */
    end() {
      isEnding = true;
    },
    /** Moves everything on. False once the sky is dark again. */
    update(
      seconds: number,
      camera: THREE.PerspectiveCamera,
      renderer: THREE.WebGLRenderer
    ) {
      renderer.getDrawingBufferSize(size);
      uniforms.uPixelsHigh.value = size.y;
      uniforms.uAspect.value = size.x / size.y;
      uniforms.uPixels.value =
        (size.y * camera.projectionMatrix.elements[5]) / 2;
      uniforms.uEye.value.copy(camera.position);
      const { elements } = camera.projectionMatrix;
      narrow = 1 / Math.max(elements[0], elements[5]);
      lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      tick(seconds);
      if (isEnding) return uniforms.uFade.value > 0;
      return next < shots.length || burning.some((shell) => shell !== null);
    },
    dispose() {
      for (const fire of firelight.uFire.value) fire.w = 0;
      for (const mesh of group.children as THREE.Mesh[]) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      shells.dispose();
      group.removeFromParent();
    },
  };
}

export type Fireworks = ReturnType<typeof createFireworks>;
