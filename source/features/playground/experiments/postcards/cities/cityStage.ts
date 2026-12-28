import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Fireworks } from "../fireworks/fireworks";
import type { FireworksPlan } from "../fireworks/show";
import type { FireworksSound } from "../fireworks/sound";
import type { City, CityScene, Place } from "./city";
import { askEarly, isSavingData, take } from "./early";
import { createFrameMask } from "./frameMask";
import { readGround } from "./groundMap";
import { createLeanPictures } from "./lean";
import { createPace } from "./pace";
import { createVeil } from "./veil";

/** The picked card, as it lies in the middle of the page. */
export interface CardLayers {
  /** The whole card: paper, picture, name and postmark. */
  card: HTMLElement;
  /** The picture on it. */
  picture: HTMLElement;
}

interface CardPicture {
  /** The picture's centre, from the middle of the canvas. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** The same centre on the card itself, as shares of its width and height. */
  originX: number;
  originY: number;
  /** How much the page already enlarges the card. */
  enlarged: number;
}

// How far past the window the picture grows, so its edges are well off the
// screen before it slows down.
const OVERSHOOT = 1.2;
const SWAP_SECONDS = 0.14;
const OPEN_SECONDS = 1.5;
const FADE_BEGINS = 0.62;
const FADE_SECONDS = 1.9;
// Going back is quicker than going in: by then the show is over.
const CLOSE_SECONDS = 0.85;
const LONGEST_FLIGHT = 1.25;
const DRAWING_SECONDS = 0.5;
const DRIFT_SECONDS = 5;
const WARM_FRAMES = 12;
// How long a card takes back to the pile, and a little more, in milliseconds.
const CARD_FLIGHT = 650;
// How close to the ground the camera may come, in metres.
const HEAD_HEIGHT = 2.2;
// The longest a frame may count for. A late frame then slows the movement
// down for a moment instead of making it jump.
const LONGEST_FRAME = 0.034;
// While nobody turns the view only water and flags move, and half the frames
// show that just as well. The first touch brings them all back.
const STILL_AFTER = 0.7;
const STILL_FRAME = 0.028;
// How long night takes to fall, with room to spare.
const DUSK_SECONDS = 4;
// The first shell waits for the last of the daylight.
const UNTIL_DARK = 1.7;
// The way to where the fireworks are best seen: long enough to be a walk.
const STROLL_SECONDS = [3.5, 6.5];
// How far up one may look from there. The usual view stops at the horizon.
const LOOK_UP = 1.78;
// Less than half a millimetre is not a movement.
const MOVED = 2.5e-7;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const mix = (from: number, to: number, t: number) => from + (to - from) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
/** The smaller of two numbers, going from one to the other without a corner. */
const softMin = (a: number, b: number, softness: number) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / softness);
  return mix(b, a, h) - softness * h * (1 - h);
};
const toVector = ([east, north, up]: Place) =>
  new THREE.Vector3(east, up, -north);
const nextFrame = () =>
  new Promise((resolve) => requestAnimationFrame(resolve));

/** Moves things on by some seconds. False once it has arrived. */
type Step = (seconds: number) => boolean;

interface Celebration {
  plan: FireworksPlan;
  fireworks: Fireworks;
  sound: FireworksSound;
}

/**
 * One city, from the moment its card is picked until the card is put down.
 *
 * The canvas always fills the page and never moves or changes size. The card's
 * picture, its edges and the city are all drawn inside it, so growing
 * out of the card is one continuous zoom with nothing to change places.
 */
export class CityStage {
  /** Shortens every movement to a plain fade. */
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)")
    .matches;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(42, 1, 1, 24000);
  private readonly controls: OrbitControls;
  private readonly eye: THREE.Vector3;
  private readonly target: THREE.Vector3;
  private readonly abort = new AbortController();
  private readonly zoom = new THREE.Matrix4();
  private readonly crop = new THREE.Vector4();

  private cityScene: CityScene | null = null;
  private ground: ReturnType<typeof readGround> | null = null;
  /** How far the camera is above the lowest it may go. */
  private clearance = 100;
  private veil: ReturnType<typeof createVeil> | null = null;
  private mask: ReturnType<typeof createFrameMask> | null = null;
  private pace: ReturnType<typeof createPace> | null = null;
  private readonly lean: ReturnType<typeof createLeanPictures>;
  private refining: Promise<void> | null = null;
  private step: Step | null = null;
  private frame = 0;
  private last = 0;
  private clock = 0;
  private settled = 0;
  /** Where the camera stood in the last frame, and for how long already. */
  private readonly seenFrom = new THREE.Vector3();
  private readonly seenAt = new THREE.Vector3();
  private still = 0;
  private inside = false;
  private nightTurn = 0;
  /** The night's files are here, on their way, or being unpacked. */
  private isNightComing = false;
  private callOffNight: (() => void) | null = null;
  /** Called when the night can be had without waiting for a download. */
  onNightReady: (() => void) | null = null;
  /** Called when all of the city is there by day, with the visitor in it. */
  onDayComplete: (() => void) | null = null;
  private celebration: Promise<Celebration> | null = null;
  private sound: FireworksSound | null = null;
  /** The show that is on, if there is one. */
  private show: Celebration | null = null;
  /** Called when the last ember is out. */
  onFireworksEnd: (() => void) | null = null;
  private width = 1;
  private height = 1;

  constructor(
    private readonly city: City,
    private readonly canvas: HTMLCanvasElement,
    private readonly layers: CardLayers
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
      stencil: false,
      alpha: true,
    });
    this.renderer.autoClear = false;
    this.lean = createLeanPictures(this.renderer);
    this.scene.matrixAutoUpdate = false;
    this.eye = toVector(city.opening.eye);
    this.target = toVector(city.opening.target);

    this.controls = new OrbitControls(this.camera, canvas);
    // The controls take over from the opening view, so whatever they allow has
    // to include it. If not, they would nudge the camera as they switch on.
    const openingAngle = new THREE.Spherical().setFromVector3(
      this.eye.clone().sub(this.target)
    ).phi;
    Object.assign(this.controls, {
      enabled: false,
      enableDamping: true,
      dampingFactor: 0.07,
      minDistance: city.reach[0],
      maxDistance: city.reach[1],
      maxPolarAngle: Math.max(1.62, openingAngle + 0.06),
      rotateSpeed: 0.55,
      zoomSpeed: 0.8,
    });
    if (city.far) this.camera.far = city.far;
    this.standAtOpening();
  }

  /**
   * Loads the city and runs it out of sight at the opening view, until it is
   * truly ready: files in, shaders built, pictures on the graphics chip and
   * a few frames drawn.
   */
  async load(onProgress: (progress: number) => void) {
    const { signal } = this.abort;
    // The last tenth is the warm-up, so the ring never sits full and waiting.
    const drawing = take(this.city.drawing, { signal })
      .then((response) => response.blob())
      .then((blob) =>
        createImageBitmap(blob, {
          imageOrientation: "flipY",
          premultiplyAlpha: "none",
          colorSpaceConversion: "none",
        })
      );
    const [cityScene, bitmap] = await Promise.all([
      this.city.load(this.renderer, {
        signal,
        onProgress: (progress) => {
          // The rest of the city, fetched later, is not what the ring shows.
          if (!this.cityScene) onProgress(progress * 0.9);
        },
      }),
      drawing,
    ]);
    if (signal.aborted) {
      cityScene.dispose();
      signal.throwIfAborted();
    }
    this.cityScene = cityScene;
    this.scene.add(cityScene.group);
    this.ground = readGround(cityScene.group);
    this.veil = createVeil(bitmap);
    this.scene.add(this.veil.mesh);
    // Its own size, before any scaling or tilting.
    const picture = getComputedStyle(this.layers.picture);
    this.mask = createFrameMask(
      picture.getPropertyValue("--picture-edge"),
      parseFloat(picture.width),
      parseFloat(picture.height)
    );
    this.scene.add(this.mask.mesh);
    this.pace = createPace(
      this.renderer,
      Math.min(devicePixelRatio, cityScene.tier.dpr),
      () => cityScene.ease()
    );

    this.fit();
    this.crop.set(0, 0, this.width, this.height);
    await this.warmUp(signal, (done) => onProgress(0.9 + 0.1 * done));
  }

  /**
   * Fetches the rest of the city. Best done behind the card, where nobody can
   * see surfaces sharpen; if the card is opened meanwhile, it waits its turn.
   */
  refine() {
    const { cityScene, lean } = this;
    const { signal } = this.abort;
    if (!cityScene || this.refining) return;
    const { group } = cityScene;
    const quiet = () => this.quiet();
    // Each sharper picture is packed as it arrives, before the next one comes.
    // The ones it takes over from are about to go, so they are not worth it.
    const passing = lean.current(group);
    this.refining = cityScene
      .refine(async () => {
        await quiet();
        await lean.sweep(group, quiet, passing);
      })
      .then(() => lean.sweep(group, quiet))
      .then(async () => {
        await quiet();
        if (!this.inside) await this.warmUp(signal);
      })
      .catch((error: unknown) => {
        // The opening version stays, which is still a whole city.
        if (!signal.aborted) console.warn(error);
      });
  }

  /** Waits until no movement is playing that a held-up frame would show in. */
  private async quiet() {
    const { signal } = this.abort;
    signal.throwIfAborted();
    while (this.step) {
      await nextFrame();
      signal.throwIfAborted();
    }
  }

  /** Grows the card's picture until it is the page, and fades into the city. */
  async enter() {
    const { veil, mask } = this;
    if (!veil || !mask) return;
    const card = this.measure();
    this.standAtOpening();
    void this.cityScene?.setNight?.(false, true);
    veil.cover(1);
    mask.mesh.visible = true;
    this.placeView(card, 0);

    // The canvas comes up over the very same picture before anything moves.
    await this.play((seconds) => {
      const t = clamp(seconds / SWAP_SECONDS);
      mask.presence(t);
      return t < 1;
    });
    this.layers.picture.style.visibility = "hidden";

    await this.play((seconds) => {
      const opened = this.calm ? 1 : clamp(seconds / OPEN_SECONDS);
      const fade = (seconds - (this.calm ? 0 : FADE_BEGINS)) / FADE_SECONDS;
      this.place(card, easeInOut(opened));
      veil.cover(1 - clamp(fade));
      return fade < 1;
    });
    mask.mesh.visible = false;
    this.inside = true;
    this.settled = 0;
    this.controls.enabled = true;
    // The city is a place, not a picture: drift a little closer to show it.
    if (!this.calm) this.driftCloser();
    this.refine();
    void this.refining?.then(() => {
      if (this.abort.signal.aborted) return;
      this.onDayComplete?.();
      this.askForNight();
    });
  }

  /**
   * Fetches the night's files once the day is complete, and leaves them packed.
   * They cost no frames and no graphics memory unless night is asked for.
   */
  private askForNight() {
    const files = this.cityScene?.nightFiles;
    if (!files || this.isNightComing || isSavingData()) return;
    this.isNightComing = true;
    const night = askEarly(files, "low");
    this.callOffNight = night.callOff;
    void night.arrived.then((isHere) => {
      if (isHere) this.onNightReady?.();
      // Tried again on the next visit, or when night is asked for.
      else this.isNightComing = false;
    });
  }

  /** Unpacks the night just ahead of being asked for it. */
  async prepareNight() {
    this.isNightComing = true;
    await this.cityScene?.prepareNight?.();
    // Someone may only have brushed past the moon, and not know what it does.
    this.onNightReady?.();
  }

  /** Lets night fall or day break, once everything for it is ready. */
  async setNight(on: boolean) {
    const { cityScene, lean } = this;
    const turn = ++this.nightTurn;
    if (on) {
      await this.prepareNight();
      await this.renderer.compileAsync(this.scene, this.camera);
      // Changed their mind, or left, while it loaded.
      if (turn !== this.nightTurn) return;
    }
    this.still = -DUSK_SECONDS;
    await cityScene?.setNight?.(on, this.calm);
    // The night's own pictures. Nobody has to wait for it, and leaving ends it.
    if (!on || !cityScene) return;
    lean.sweep(cityScene.group, () => this.quiet()).catch(() => undefined);
  }

  /**
   * Gets the fireworks and their noise ready, out of sight, so that a press on
   * the button has nothing left to wait for.
   */
  prepareFireworks() {
    this.celebration ??= this.makeCelebration().catch((error: unknown) => {
      this.celebration = null;
      throw error;
    });
    return this.celebration;
  }

  private async makeCelebration(): Promise<Celebration> {
    const [plan, { createFireworks }, { createFireworksSound }] =
      await Promise.all([
        this.city.fireworks(),
        import("../fireworks/fireworks"),
        import("../fireworks/sound"),
      ]);
    const sound = await createFireworksSound();
    this.sound = sound;
    await this.quiet();
    const { eye, target } = plan.view;
    const usual = toVector(eye).distanceTo(toVector(target)) + plan.reach;
    const hear = (place: Place) => {
      const way = toVector(place).sub(this.camera.position);
      const distance = way.length();
      const right = new THREE.Vector3().setFromMatrixColumn(
        this.camera.matrixWorld,
        0
      );
      return { distance, side: right.dot(way) / distance, usual };
    };
    const fireworks = createFireworks({
      plan,
      richness: { low: 0, medium: 0.4 }[this.cityScene!.tier.name] ?? 1,
      onLaunch: (cue) => sound.launch(cue, hear(cue.from)),
      onOpen: (cue) => sound.open(cue, hear(cue.at)),
    });
    this.scene.add(fireworks.group);
    await this.renderer.compileAsync(fireworks.group, this.camera, this.scene);
    fireworks.group.visible = false;
    return { plan, fireworks, sound };
  }

  /** Walks to the best spot and lets them off. Best begun as night falls. */
  async startFireworks(isDark: boolean) {
    const celebration = await this.prepareFireworks();
    if (!this.inside) return;
    const { plan, fireworks } = celebration;
    this.show = celebration;
    fireworks.group.visible = true;
    fireworks.start(isDark ? 0 : UNTIL_DARK);
    this.strollTo(toVector(plan.view.eye), toVector(plan.view.target));
  }

  /** Has to be called from inside a press, or browsers keep it silent. */
  wakeSound() {
    try {
      this.sound?.wake();
    } catch {
      // Fireworks without a sound are still worth seeing.
    }
  }

  /** Lets what is in the sky fade, and sends up no more. */
  stopFireworks() {
    this.show?.fireworks.end();
    this.show?.sound.hush();
  }

  private runShow(seconds: number) {
    if (!this.show) return;
    const { fireworks } = this.show;
    // There is always something moving, so every frame counts.
    this.still = Math.min(0, this.still);
    if (fireworks.update(seconds, this.camera, this.renderer)) return;
    fireworks.group.visible = false;
    this.show = null;
    this.onFireworksEnd?.();
  }

  /** Back to the opening view, into the drawing, and down onto the card. */
  async leave() {
    const { veil, mask } = this;
    if (!veil || !mask) return;
    this.inside = false;
    this.controls.enabled = false;
    this.stopFireworks();
    // The drawing is of the day, so day breaks on the way back to it.
    void this.setNight(false);
    await this.flyToOpening((covered) => veil.cover(covered));

    const card = this.measure();
    mask.mesh.visible = true;
    mask.presence(1);
    await this.play((seconds) => {
      const t = this.calm ? 1 : clamp(seconds / CLOSE_SECONDS);
      this.place(card, 1 - easeInOut(t));
      return t < 1;
    });

    // Landed: the card shows its own picture again, right under this one.
    this.layers.picture.style.visibility = "";
    this.layers.card.style.cssText = "";
    await this.play((seconds) => {
      const t = clamp(seconds / SWAP_SECONDS);
      mask.presence(1 - t);
      return t < 1;
    });
    this.stop();
  }

  resize() {
    this.still = 0;
    if (this.cityScene) this.fit();
    if (this.inside) this.look(1, 0, 0);
  }

  dispose() {
    this.abort.abort();
    this.callOffNight?.();
    this.stop();
    void this.celebration?.then(
      ({ sound, fireworks }) => {
        sound.dispose();
        fireworks.dispose();
      },
      () => undefined
    );
    this.layers.card.style.cssText = "";
    this.layers.picture.style.visibility = "";
    this.controls.dispose();
    // Letting go of a whole city holds up the graphics chip for a moment. The
    // card is flying back to the pile just now, so that waits until it is there.
    setTimeout(() => {
      this.cityScene?.dispose();
      this.veil?.dispose();
      this.mask?.dispose();
      this.renderer.dispose();
      this.renderer.forceContextLoss();
    }, CARD_FLIGHT);
  }

  /** The side of the square drawing when the page is full of it. */
  private get square() {
    return Math.max(this.width, this.height);
  }

  private standAtOpening() {
    this.camera.position.copy(this.eye);
    this.controls.target.copy(this.target);
    this.camera.lookAt(this.target);
  }

  /**
   * Where the card's picture is, with the card level and at its own size. Going
   * in, it lies like that already and is not touched. Coming back, it is still
   * as large as the page, and out of sight.
   */
  private measure(): CardPicture {
    const { card, picture } = this.layers;
    if (card.style.transform) card.style.transform = "none";
    const box = picture.getBoundingClientRect();
    const canvas = this.canvas.getBoundingClientRect();
    const paper = card.getBoundingClientRect();
    const enlarged = box.width / parseFloat(getComputedStyle(picture).width);
    return {
      x: box.left + box.width / 2 - (canvas.left + canvas.width / 2),
      y: box.top + box.height / 2 - (canvas.top + canvas.height / 2),
      width: box.width,
      height: box.height,
      originX: (box.left + box.width / 2 - paper.left) / paper.width,
      originY: (box.top + box.height / 2 - paper.top) / paper.height,
      enlarged,
    };
  }

  /**
   * Fits the canvas to the page, and gives the camera exactly the part of the
   * square view that this page shows. That is what keeps drawing and city in
   * step on every screen shape.
   */
  private fit() {
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    const half = Math.tan((this.city.opening.angle * Math.PI) / 360);
    this.camera.aspect = this.width / this.height;
    this.camera.fov =
      (Math.atan((half * this.height) / this.square) * 360) / Math.PI;
    this.renderer.setSize(this.width, this.height, false);
    this.look(1, 0, 0);
  }

  /** Shows the view at a fraction of the page's size, off centre by pixels. */
  private look(scale: number, x: number, y: number) {
    const { camera, veil, width, height, square } = this;
    const right = (x / width) * 2;
    const up = (-y / height) * 2;
    this.focusDepth();
    camera.updateProjectionMatrix();
    if (scale !== 1 || x || y) {
      // Zooms the finished picture, not the camera, so it stays the same view.
      this.zoom.set(
        scale,
        0,
        0,
        right,
        0,
        scale,
        0,
        up,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1
      );
      camera.projectionMatrix.premultiply(this.zoom);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    veil?.look(width / square, height / square, scale, right, up);
  }

  /** Puts everything anywhere between the card (0) and the full page (1). */
  private place(card: CardPicture, t: number) {
    this.placeView(card, t);
    this.placePaper(card, t);
  }

  /** How many times its size on the card the picture has grown. */
  private growth(card: CardPicture, t: number) {
    return {
      x: Math.pow((this.width * OVERSHOOT) / card.width, t),
      y: Math.pow((this.height * OVERSHOOT) / card.height, t),
    };
  }

  /** The picture and its edges, inside the canvas. */
  private placeView(card: CardPicture, t: number) {
    const { mask, width, height, square } = this;
    const long = Math.max(card.width, card.height);
    const { x: grownX, y: grownY } = this.growth(card, t);
    const x = card.x * (1 - t);
    const y = card.y * (1 - t);

    // The view grows with its frame, and comes to rest at full size while the
    // frame carries on out of sight.
    const reach = Math.log(square / long);
    const growth = Math.log((square * OVERSHOOT) / long) * t;
    const scale =
      t === 1
        ? 1
        : (long / square) *
          Math.exp(softMin(growth, reach, Math.log(OVERSHOOT)));
    this.look(scale, x, y);
    mask?.box(
      (x / width) * 2,
      (-y / height) * 2,
      (card.width * grownX) / width,
      (card.height * grownY) / height
    );

    // Only the part behind the frame needs drawing.
    const halfWidth = (card.width * grownX) / 2 + 2;
    const halfHeight = (card.height * grownY) / 2 + 2;
    const left = Math.max(0, width / 2 + x - halfWidth);
    const bottom = Math.max(0, height / 2 - y - halfHeight);
    this.crop.set(
      left,
      bottom,
      Math.min(width, width / 2 + x + halfWidth) - left,
      Math.min(height, height / 2 - y + halfHeight) - bottom
    );
  }

  /** The paper round the picture grows with it, and is soon gone. */
  private placePaper(card: CardPicture, t: number) {
    const { card: paper } = this.layers;
    const { x: grownX, y: grownY } = this.growth(card, t);
    const shiftX = (-card.x * t) / card.enlarged;
    const shiftY = (-card.y * t) / card.enlarged;
    paper.style.transition = "none";
    paper.style.transformOrigin = `${card.originX * 100}% ${card.originY * 100}%`;
    // Kept in perspective like the tilt, or the browser would redraw the card
    // a touch sharper between one frame and the next.
    paper.style.transform = `perspective(1900px) translate(${shiftX}px, ${shiftY}px) scale(${grownX}, ${grownY})`;
    paper.style.opacity = `${1 - smooth(clamp(t / 0.3))}`;
    // Once gone it is not worth drawing at all.
    paper.style.visibility = t < 0.3 ? "" : "hidden";
  }

  /** Runs a few frames nobody sees, so the first one that counts is not slow. */
  private async warmUp(signal: AbortSignal, onFrame?: (done: number) => void) {
    this.mask?.presence(0);
    await this.renderer.compileAsync(this.scene, this.camera);
    for (let i = 0; i < WARM_FRAMES && !this.step; i++) {
      signal.throwIfAborted();
      this.veil?.cover(i % 2);
      this.draw(0);
      onFrame?.((i + 1) / WARM_FRAMES);
      await nextFrame();
    }
  }

  private driftCloser() {
    const from = this.camera.position.clone();
    const to = from.clone().lerp(this.controls.target, 0.09);
    this.wander(DRIFT_SECONDS, (t) =>
      this.camera.position.lerpVectors(from, to, t)
    );
  }

  private strollTo(eye: THREE.Vector3, target: THREE.Vector3) {
    this.controls.maxPolarAngle = Math.max(
      LOOK_UP,
      this.controls.maxPolarAngle
    );
    const { away, place } = this.planSwing(eye, target);
    const [quickest, slowest] = STROLL_SECONDS;
    const seconds = this.calm ? 0 : Math.min(slowest, quickest + away);
    this.wander(seconds, place);
  }

  /** Moves by itself from 0 to 1, until it arrives or somebody takes over. */
  private wander(seconds: number, place: (t: number) => void) {
    let spent = 0;
    const cancel = () => {
      this.controls.removeEventListener("start", cancel);
      if (this.step === move) this.step = null;
    };
    const move: Step = (passed) => {
      spent += passed;
      const t = seconds ? clamp(spent / seconds) : 1;
      place(smooth(t));
      if (t === 1) cancel();
      return t < 1;
    };
    this.controls.addEventListener("start", cancel);
    this.step = move;
  }

  /**
   * Plans the way from here to another view, round what is being looked at
   * instead of through it. `away` tells how far that is, roughly.
   */
  private planSwing(eye: THREE.Vector3, lookAt: THREE.Vector3) {
    const { camera, controls } = this;
    // Lets go of any swing still left in the controls from the last drag.
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;

    const from = new THREE.Spherical().setFromVector3(
      camera.position.clone().sub(controls.target)
    );
    const to = new THREE.Spherical().setFromVector3(eye.clone().sub(lookAt));
    // The short way round.
    const turn =
      THREE.MathUtils.euclideanModulo(
        to.theta - from.theta + Math.PI,
        Math.PI * 2
      ) - Math.PI;
    const target = controls.target.clone();
    const away =
      Math.abs(turn) * 0.45 +
      Math.abs(to.phi - from.phi) * 0.45 +
      Math.abs(Math.log(to.radius / from.radius)) * 0.35 +
      target.distanceTo(lookAt) / 500;
    const now = new THREE.Spherical();
    const place = (t: number) => {
      controls.target.lerpVectors(target, lookAt, t);
      now.set(
        from.radius * Math.pow(to.radius / from.radius, t),
        mix(from.phi, to.phi, t),
        from.theta + turn * t
      );
      camera.position.setFromSpherical(now).add(controls.target);
    };
    return { away, place };
  }

  /** Swings back round to the opening view, with the drawing coming up last. */
  private async flyToOpening(cover: (amount: number) => void) {
    const { away, place } = this.planSwing(this.eye, this.target);
    const flight = this.calm ? 0 : Math.min(LONGEST_FLIGHT, 0.45 + away * 0.55);

    await this.play((seconds) => {
      place(flight ? smooth(clamp(seconds / flight)) : 1);
      const covered = clamp(
        (seconds - (flight - DRAWING_SECONDS * 0.8)) / DRAWING_SECONDS
      );
      cover(covered);
      return covered < 1;
    });
    this.standAtOpening();
  }

  /** Runs one movement to its end, drawing every frame. */
  private play(step: Step) {
    return new Promise<void>((resolve) => {
      let total = 0;
      const run: Step = (seconds) => {
        total += seconds;
        const more = step(total);
        if (!more) resolve();
        return more;
      };
      this.step = run;
      this.start();
    });
  }

  private start() {
    if (this.frame) return;
    this.last = 0;
    const loop = (now: number) => {
      this.frame = requestAnimationFrame(loop);
      const real = this.last ? (now - this.last) / 1000 : 0;
      const seconds = Math.min(LONGEST_FRAME, Math.max(0, real));
      const isTurning = this.inside && this.isTurning();
      if (isTurning || this.step || !this.inside) {
        this.still = Math.min(0, this.still);
      }
      if (this.still > STILL_AFTER && real < STILL_FRAME) return;
      this.last = now;
      // Before drawing: changing the sharpness empties the canvas.
      if (this.inside) {
        this.settled += seconds;
        // Held back on purpose is not the same as slow.
        if (this.settled > 1 && this.still <= STILL_AFTER) {
          this.pace?.tick(real);
        }
      }
      this.still += seconds;
      this.step?.(seconds);
      this.draw(seconds);
    };
    this.frame = requestAnimationFrame(loop);
  }

  /** Takes in what the visitor did, and tells whether it moved the view. */
  private isTurning() {
    const { camera, controls } = this;
    controls.update();
    return (
      camera.position.distanceToSquared(this.seenFrom) > MOVED ||
      controls.target.distanceToSquared(this.seenAt) > MOVED
    );
  }

  private stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.step = null;
  }

  /**
   * From high up nothing is close, so the camera may start seeing further out.
   * That leaves finer steps of depth for the ground, where surfaces lying
   * almost on top of each other would otherwise flash.
   */
  private focusDepth() {
    const { camera, controls } = this;
    const away = camera.position.distanceTo(controls.target);
    const near = Math.min(this.clearance, away) / 40;
    const wanted = Math.min(8, Math.max(1, near));
    if (Math.abs(wanted - camera.near) < camera.near * 0.05) return false;
    camera.near = wanted;
    return true;
  }

  /** The lowest the camera may go: above the ground, wherever that is. */
  private lowest(x: number, z: number) {
    const known = this.cityScene?.lowest?.(x, -z);
    if (known !== undefined) return known;
    const ground = (this.ground?.(x, z) ?? 0) + HEAD_HEIGHT;
    return Math.max(ground, this.city.lowest?.(x, -z) ?? 0);
  }

  private draw(seconds: number) {
    const { camera, controls, renderer } = this;
    if (!this.cityScene) return;
    if (!this.calm) this.clock += seconds;
    if (this.inside) {
      const { x, y, z } = camera.position;
      const lowest = this.lowest(x, z);
      camera.position.y = Math.max(y, lowest);
      this.clearance = camera.position.y - lowest;
      // Sliding the view about must not drag the point it turns around
      // under the ground either.
      const { target } = controls;
      const floor = Math.min(this.target.y, this.lowest(target.x, target.z));
      target.y = Math.max(target.y, floor);
      this.seenFrom.copy(camera.position);
      this.seenAt.copy(target);
    }
    camera.lookAt(controls.target);
    if (this.inside && this.focusDepth()) this.look(1, 0, 0);
    this.cityScene.update(camera, this.clock);
    this.runShow(seconds);
    renderer.setScissorTest(false);
    if (this.mask?.mesh.visible) {
      // Clear glass everywhere but behind the frame.
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.setScissor(this.crop);
      renderer.setScissorTest(true);
    }
    // The city stands on solid ground. Its trees leave the canvas as solid as
    // they find it, so on clear glass the page would show through them.
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(this.scene, camera);
  }
}
