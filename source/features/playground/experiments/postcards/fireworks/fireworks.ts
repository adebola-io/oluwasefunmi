import * as THREE from "three";
import { firelight, FIRES } from "../cities/firelight";
import type { Place } from "../cities/city";
import {
  GLINTS,
  glintF,
  glintV,
  haloF,
  haloV,
  PUFFS,
  riseF,
  riseV,
  SHELLS,
  smokeF,
  smokeV,
  sparkF,
  sparkV,
  trailF,
  trailV,
} from "./glsl";
import { composeShow, type Cue, type FireworksPlan, KINDS } from "./show";

const FADE_SECONDS = 0.9;
/** What has poured out goes on falling for a moment. */
const LAST_DROPS = 2.6;
/** How many pieces a trail is made of. */
const JOINTS = 7;
const RISER_JOINTS = 14;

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
}

const list = <T>(length: number, make: () => T) => Array.from({ length }, make);

// The city goes east, north and up; the page's scene is up in the middle.
const put = (vector: THREE.Vector4, [east, north, up]: Place) => {
  vector.x = east;
  vector.y = up;
  vector.z = -north;
};

/** What every spark is born with, for every shell. */
function readSparks(sparks: number) {
  const count = SHELLS * sparks;
  const ways = new Float32Array(count * 4);
  const places = new Float32Array(count * 2);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const off = () => (Math.random() - 0.5) * 0.3;
  for (let at = 0; at < count; at++) {
    const spark = at % sparks;
    // All round a ball, and then a little off, as they really fly.
    const y = 1 - ((spark + 0.5) / sparks) * 2;
    const round = Math.sqrt(1 - y * y);
    const turn = spark * golden + at;
    ways[at * 4] = Math.cos(turn) * round + off();
    ways[at * 4 + 1] = y + off();
    ways[at * 4 + 2] = Math.sin(turn) * round + off();
    ways[at * 4 + 3] = Math.random();
    places[at * 2] = Math.floor(at / sparks);
    places[at * 2 + 1] = spark / sparks;
  }
  return { ways, places, count };
}

type Sparks = ReturnType<typeof readSparks>;

function createHeads({ ways, places, count }: Sparks) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("aWay", new THREE.BufferAttribute(ways, 4));
  geometry.setAttribute("aSpark", new THREE.BufferAttribute(places, 2));
  geometry.setDrawRange(0, count);
  return geometry;
}

/** A strip of so many pieces: its side in x, and how far along it in y. */
function createRibbon(joints: number) {
  const geometry = new THREE.InstancedBufferGeometry();
  const ribbon = Array.from({ length: (joints + 1) * 2 }, (_, i) => [
    i % 2 ? 1 : -1,
    // Closer together near the front, where it bends and shines most.
    (Math.floor(i / 2) / joints) ** 1.4,
    0,
  ]);
  const corners = Array.from({ length: joints }, (_, i) =>
    [0, 1, 2, 1, 3, 2].map((corner) => corner + i * 2)
  );
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(ribbon.flat(), 3)
  );
  geometry.setIndex(corners.flat());
  return geometry;
}

function createTrails({ ways, places, count }: Sparks) {
  const geometry = createRibbon(JOINTS);
  geometry.setAttribute("aWay", new THREE.InstancedBufferAttribute(ways, 4));
  geometry.setAttribute(
    "aSpark",
    new THREE.InstancedBufferAttribute(places, 2)
  );
  geometry.instanceCount = count;
  return geometry;
}

/** Each knows its own number. */
const numberOff = (geometry: THREE.InstancedBufferGeometry, count: number) => {
  const slots = Float32Array.from({ length: count }, (_, i) => i);
  geometry.setAttribute("aSlot", new THREE.InstancedBufferAttribute(slots, 1));
  geometry.instanceCount = count;
  return geometry;
};

/** As many squares as asked for, each knowing its own number. */
function createSquares(count: number) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
      3
    )
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return numberOff(geometry, count);
}

/** Light on light: it only ever adds, and leaves the canvas as solid as it is. */
const GLOWING = {
  glslVersion: THREE.GLSL3,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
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
  /** For each shell. */
  const sparks = Math.round(THREE.MathUtils.lerp(80, 190, richness));
  const blow = dice() * Math.PI * 2;

  const uniforms = {
    uFrom: { value: list(SHELLS, () => new THREE.Vector4()) },
    uAt: { value: list(SHELLS, () => new THREE.Vector4(0, 0, 0, -99)) },
    uHow: { value: list(SHELLS, () => new THREE.Vector4(1, 1, 0, 0)) },
    uInk: { value: list(SHELLS, () => new THREE.Vector3()) },
    uInk2: { value: list(SHELLS, () => new THREE.Vector3()) },
    uFull: { value: list(SHELLS, () => 1) },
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
    uSparks: { value: sparks },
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
  const add = (mesh: THREE.Points | THREE.Mesh, order: number) => {
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    group.add(mesh);
  };
  const smoke = glowing(smokeV, smokeF);
  smoke.blendDst = THREE.OneMinusSrcAlphaFactor;
  const born = readSparks(sparks);
  add(new THREE.Mesh(createSquares(PUFFS), smoke), 100);
  add(new THREE.Mesh(createSquares(SHELLS), glowing(haloV, haloF)), 101);
  const risers = numberOff(createRibbon(RISER_JOINTS), SHELLS);
  add(new THREE.Mesh(risers, glowing(riseV, riseF)), 102);
  add(new THREE.Mesh(createTrails(born), glowing(trailV, trailF)), 102);
  add(new THREE.Points(createHeads(born), glowing(sparkV, sparkF)), 103);
  if (plan.isByWater) {
    const water = new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(water, glowing(glintV, glintF));
    mesh.position.y = 0.12;
    add(mesh, 99);
  }

  let cues: Cue[] = [];
  let next = 0;
  let clock = 0;
  let puff = 0;
  let isEnding = false;
  const burning = list<Burning | null>(SHELLS, () => null);
  const size = new THREE.Vector2();
  const ink = new THREE.Color();

  const paint = (vector: THREE.Vector3, colour: string) => {
    // Kept as written: these are added to the finished picture.
    ink.setStyle(colour, THREE.LinearSRGBColorSpace);
    vector.set(ink.r, ink.g, ink.b);
  };

  const isBurner = ({ kind }: Cue) => kind === "fountain" || kind === "fall";

  /** When the sky is as full as it gets, nobody will miss a shell. */
  const findRoom = (cue: Cue) => {
    const free = burning.indexOf(null);
    if (free >= 0 || !isBurner(cue)) return free;
    // What burns for long gets the place of the one that is nearest its end.
    const left = burning.map((shell) =>
      shell && !isBurner(shell.cue)
        ? shell.cue.opens + shell.cue.life
        : Infinity
    );
    return left.indexOf(Math.min(...left));
  };

  const light = (cue: Cue) => {
    const slot = findRoom(cue);
    if (slot < 0) return;
    burning[slot] = { cue, hasOpened: false };
    const { uFrom, uAt, uHow, uInk, uInk2, uFull } = uniforms;
    put(uFrom.value[slot], cue.from);
    uFrom.value[slot].w = cue.climbs;
    put(uAt.value[slot], cue.at);
    uHow.value[slot].set(cue.size, cue.life, KINDS[cue.kind], dice());
    uFull.value[slot] = cue.fullness;
    paint(uInk.value[slot], cue.inks[0]);
    paint(uInk2.value[slot], cue.inks[1]);
    if (cue.climbs) onLaunch?.(cue);
  };

  const leaveSmoke = (cue: Cue) => {
    puff = (puff + 1) % PUFFS;
    put(uniforms.uPuff.value[puff], cue.at);
    uniforms.uPuff.value[puff].w = 0;
    uniforms.uPuffHow.value[puff].set(cue.size, dice());
  };

  /** How bright a shell shines on what is round it, this long after opening. */
  const shine = (cue: Cue, age: number) => {
    if (age < 0) return 0;
    if (isBurner(cue)) {
      return 0.14 * Math.min(1, age, Math.max(0, cue.life - age));
    }
    const flash = Math.exp(-age * 5) * (cue.kind === "salute" ? 2 : 1.2);
    const glow = Math.max(0, 1 - age / cue.life) ** 1.5 * 0.7;
    // A rocket from someone's yard does not light up a landmark.
    return (flash + glow) * Math.min(1.3, cue.size / (reach * 0.3));
  };

  /** Hands the brightest bursts to the city, the water and the smoke. */
  const shed = () => {
    const bright = burning
      .flatMap((shell, slot) => {
        const power = shell && shine(shell.cue, uniforms.uAt.value[slot].w);
        return power ? [{ slot, power: power * uniforms.uFade.value }] : [];
      })
      .sort((a, b) => b.power - a.power);
    // Eyes get used to the light, so many at once do not go plain white.
    const glare = bright.reduce((sum, { power }) => sum + power, 0);
    const gain = 1.15 / (1 + Math.max(0, glare - 0.8) * 0.26);
    const change = gain - uniforms.uGain.value;
    // They close quicker than they open again.
    uniforms.uGain.value += change * (change < 0 ? 0.6 : 0.12);
    for (let i = 0; i < GLINTS; i++) {
      const shell = bright[i];
      const glint = uniforms.uGlint.value[i];
      const glintInk = uniforms.uGlintInk.value[i];
      if (shell) {
        glint.copy(uniforms.uAt.value[shell.slot]);
        glint.w = shell.power;
        glintInk.copy(uniforms.uInk.value[shell.slot]);
      } else glint.w = 0;
      if (i >= FIRES) continue;
      // The city's own shaders go by east, north and up.
      firelight.uFire.value[i].set(
        glint.x,
        -glint.z,
        glint.y,
        1 / (reach * reach)
      );
      firelight.uFireInk.value[i]
        .copy(glintInk)
        .multiplyScalar(shell ? shell.power * 2.8 : 0);
    }
  };

  const tick = (seconds: number) => {
    clock += seconds;
    uniforms.uTime.value = clock;
    if (isEnding) {
      const left = uniforms.uFade.value - seconds / FADE_SECONDS;
      uniforms.uFade.value = Math.max(0, left);
    }
    while (
      !isEnding &&
      next < cues.length &&
      cues[next].opens - cues[next].climbs <= clock
    ) {
      light(cues[next++]);
    }
    for (const cloud of uniforms.uPuff.value) {
      if (cloud.w >= 0) cloud.w += seconds;
    }
    burning.forEach((shell, slot) => {
      if (!shell) return;
      const { cue } = shell;
      const age = clock - cue.opens;
      uniforms.uAt.value[slot].w = age;
      if (age >= 0 && !shell.hasOpened) {
        shell.hasOpened = true;
        if (!isBurner(cue) && cue.kind !== "mine") leaveSmoke(cue);
        if (!isEnding) onOpen?.(cue);
      }
      if (age > cue.life + (isBurner(cue) ? LAST_DROPS : 0)) {
        burning[slot] = null;
        uniforms.uAt.value[slot].w = -99;
      }
    });
    shed();
  };

  return {
    group,
    /** Begins the show, after some seconds of quiet. */
    start(quiet: number) {
      cues = composeShow(plan, dice);
      next = 0;
      clock = -quiet;
      isEnding = false;
      uniforms.uFade.value = 1;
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
      tick(seconds);
      if (isEnding) return uniforms.uFade.value > 0;
      return next < cues.length || burning.some((shell) => shell !== null);
    },
    dispose() {
      for (const fire of firelight.uFire.value) fire.w = 0;
      for (const mesh of group.children as THREE.Mesh[]) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      group.removeFromParent();
    },
  };
}

export type Fireworks = ReturnType<typeof createFireworks>;
