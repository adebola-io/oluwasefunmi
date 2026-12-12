// Draws the birthday celebration on an OffscreenCanvas: balloons in outline,
// like the page's doodles, rising on a wandering breeze, and small doodle
// marks thrown in from the bottom corners. Posts "complete" when everything
// has left the screen.

const ACTIVE_BALLOONS = 8;
const TOTAL_BALLOONS = 22;
const MAX_CONFETTI = 170;
const SPRAY_MS = 2400;
const GRAVITY = 0.16;
const DRAG = 0.992;
const LINE = 2.2;

type MarkShape = "sparkle" | "plus" | "circle" | "squiggle" | "tick" | "star";
const SHAPES: MarkShape[] = [
  "sparkle",
  "plus",
  "circle",
  "squiggle",
  "tick",
  "star",
];

interface Balloon {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  wind: number;
  windTarget: number;
  phase: number;
  sway: number;
  tilt: number;
  /** Small per-balloon dents, so no two outlines are the same. */
  wobble: number[];
  color: string;
}

interface Mark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  spin: number;
  shape: MarkShape;
  color: string;
  life: number;
  maxLife: number;
}

type Message =
  | {
      type: "start";
      canvas: OffscreenCanvas;
      width: number;
      height: number;
      ratio: number;
      palette: string[];
    }
  | { type: "resize"; width: number; height: number; ratio: number }
  | { type: "stop" };

const between = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];

function createBalloon(
  width: number,
  height: number,
  palette: string[],
  index: number,
  first: boolean
): Balloon {
  const wait = first
    ? between(index * 200, index * 380 + height * 0.7)
    : between(240, 1000);
  return {
    x: between(width * 0.06, width * 0.94),
    y: height + wait,
    radius: between(20, 36),
    vx: between(-1.6, 1.6),
    vy: between(-4.4, -2.6),
    wind: between(-0.8, 0.8),
    windTarget: between(-1.6, 1.6),
    phase: between(0, Math.PI * 2),
    sway: between(0.8, 1.7),
    tilt: 0,
    wobble: Array.from({ length: 4 }, () => between(-0.06, 0.06)),
    color: palette[index % palette.length],
  };
}

function createMark(
  width: number,
  height: number,
  palette: string[],
  side: -1 | 1
): Mark {
  const angle = side === -1 ? between(-1.2, -0.35) : between(-2.8, -1.95);
  const force = between(9, 18);
  return {
    x: side === -1 ? -10 : width + 10,
    y: height + between(6, 30),
    vx: Math.cos(angle) * force,
    vy: Math.sin(angle) * force,
    size: between(6, 12),
    rotation: between(0, Math.PI * 2),
    spin: between(-0.24, 0.24),
    shape: pick(SHAPES),
    color: pick(palette),
    life: 0,
    maxLife: between(120, 190),
  };
}

/** A balloon drawn the way the pen would: one outline, a knot, a string. */
function drawBalloon(
  context: OffscreenCanvasRenderingContext2D,
  balloon: Balloon,
  time: number
) {
  const w = balloon.radius * 1.5;
  const h = balloon.radius * 1.9;
  const [a, b, c, d] = balloon.wobble;

  context.save();
  context.translate(balloon.x, balloon.y);
  context.rotate(balloon.tilt);
  context.strokeStyle = balloon.color;
  context.lineWidth = LINE;
  context.lineCap = "round";
  context.lineJoin = "round";

  // The body: four curves meeting at the knot, slightly uneven.
  context.beginPath();
  context.moveTo(0, h);
  context.bezierCurveTo(
    -w * (0.9 + a),
    h * 0.75,
    -w * (1.05 + b),
    -h * 0.2,
    -w * 0.55,
    -h * 0.78
  );
  context.bezierCurveTo(
    -w * 0.25,
    -h * (1.05 + c),
    w * 0.25,
    -h * (1.05 + d),
    w * 0.55,
    -h * 0.78
  );
  context.bezierCurveTo(
    w * (1.05 + a),
    -h * 0.2,
    w * (0.9 + c),
    h * 0.75,
    0,
    h
  );
  context.globalAlpha = 0.1;
  context.fillStyle = balloon.color;
  context.fill();
  context.globalAlpha = 1;
  context.stroke();

  // A short highlight stroke inside the top left.
  context.beginPath();
  context.arc(-w * 0.18, -h * 0.28, w * 0.5, Math.PI * 1.08, Math.PI * 1.38);
  context.stroke();

  // The knot.
  context.beginPath();
  context.moveTo(-4, h + 5);
  context.lineTo(0, h);
  context.lineTo(4, h + 5);
  context.closePath();
  context.stroke();

  // The string, curling as the balloon sways.
  const curl = Math.sin(time * 0.003 + balloon.phase) * 7;
  context.lineWidth = 1.4;
  context.globalAlpha = 0.7;
  context.beginPath();
  context.moveTo(0, h + 5);
  context.bezierCurveTo(curl, h * 1.5, -curl, h * 2.1, curl * 0.6, h * 2.7);
  context.stroke();
  context.restore();
}

function drawMark(context: OffscreenCanvasRenderingContext2D, mark: Mark) {
  const s = mark.size;
  context.save();
  // Full strength for most of the fall; fades out over the last quarter.
  const left = 1 - mark.life / mark.maxLife;
  context.globalAlpha = Math.min(Math.max(left / 0.25, 0), 1);
  context.translate(mark.x, mark.y);
  context.rotate(mark.rotation);
  context.strokeStyle = mark.color;
  context.lineWidth = 2.4;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();

  if (mark.shape === "plus") {
    context.moveTo(-s, 0);
    context.lineTo(s, 0);
    context.moveTo(0, -s);
    context.lineTo(0, s);
  } else if (mark.shape === "circle") {
    context.arc(0, 0, s * 0.6, 0, Math.PI * 2);
  } else if (mark.shape === "tick") {
    context.moveTo(-s * 0.8, 0);
    context.lineTo(s * 0.8, 0);
  } else if (mark.shape === "squiggle") {
    context.moveTo(-s, 0);
    context.quadraticCurveTo(-s * 0.5, -s * 0.7, 0, 0);
    context.quadraticCurveTo(s * 0.5, s * 0.7, s, 0);
  } else if (mark.shape === "sparkle") {
    const k = s * 0.18;
    context.moveTo(0, -s);
    context.lineTo(k, -k);
    context.lineTo(s, 0);
    context.lineTo(k, k);
    context.lineTo(0, s);
    context.lineTo(-k, k);
    context.lineTo(-s, 0);
    context.lineTo(-k, -k);
    context.closePath();
  } else {
    for (let point = 0; point < 10; point += 1) {
      const radius = point % 2 === 0 ? s : s * 0.45;
      const angle = (point * Math.PI) / 5 - Math.PI / 2;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (point === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
  }

  context.stroke();
  context.restore();
}

function createCelebration(
  canvas: OffscreenCanvas,
  context: OffscreenCanvasRenderingContext2D,
  palette: string[]
) {
  let width = 0;
  let height = 0;
  let frame = 0;
  let stopped = false;
  let launched = 0;
  const start = performance.now();
  const balloons: Balloon[] = [];
  const marks: Mark[] = [];

  const resize = (nextWidth: number, nextHeight: number, ratio: number) => {
    width = nextWidth;
    height = nextHeight;
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (launched === 0) {
      for (let index = 0; index < ACTIVE_BALLOONS; index += 1) {
        balloons.push(createBalloon(width, height, palette, index, true));
        launched += 1;
      }
    }
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    context.clearRect(0, 0, width, height);
    postMessage({ type: "complete" });
  };

  const animate = (time: number) => {
    context.clearRect(0, 0, width, height);

    if (time - start < SPRAY_MS) {
      for (
        let burst = 0;
        burst < 5 && marks.length < MAX_CONFETTI;
        burst += 1
      ) {
        marks.push(createMark(width, height, palette, -1));
        marks.push(createMark(width, height, palette, 1));
      }
    }

    for (let index = balloons.length - 1; index >= 0; index -= 1) {
      const balloon = balloons[index];
      const sway = Math.sin(time * 0.0018 * balloon.sway + balloon.phase);
      balloon.wind += (balloon.windTarget - balloon.wind) * 0.015;
      balloon.vx += (balloon.wind + sway * 1.2 - balloon.vx) * 0.035;
      balloon.vy += (-3.6 - Math.abs(sway) * 0.35 - balloon.vy) * 0.025;
      balloon.x += balloon.vx;
      balloon.y += balloon.vy;
      balloon.tilt += (balloon.vx * 0.09 - balloon.tilt) * 0.08;
      if (Math.abs(balloon.wind - balloon.windTarget) < 0.05) {
        balloon.windTarget = between(-1.6, 1.6);
      }

      const gone =
        balloon.y < -balloon.radius * 6 ||
        balloon.x < -balloon.radius * 5 ||
        balloon.x > width + balloon.radius * 5;
      if (!gone) {
        drawBalloon(context, balloon, time);
      } else if (launched < TOTAL_BALLOONS) {
        balloons[index] = createBalloon(
          width,
          height,
          palette,
          launched,
          false
        );
        launched += 1;
      } else {
        balloons.splice(index, 1);
      }
    }

    for (let index = marks.length - 1; index >= 0; index -= 1) {
      const mark = marks[index];
      mark.life += 1;
      mark.vy += GRAVITY;
      mark.vx *= DRAG;
      mark.vy *= DRAG;
      mark.x += mark.vx;
      mark.y += mark.vy;
      mark.rotation += mark.spin;
      if (mark.life >= mark.maxLife || mark.y > height + 80) {
        marks.splice(index, 1);
      } else {
        drawMark(context, mark);
      }
    }

    if (
      launched >= TOTAL_BALLOONS &&
      balloons.length === 0 &&
      marks.length === 0
    ) {
      stop();
      return;
    }
    frame = requestAnimationFrame(animate);
  };

  return { animate, resize, stop };
}

let celebration: ReturnType<typeof createCelebration> | undefined;

self.onmessage = (event: MessageEvent<Message>) => {
  const message = event.data;
  if (message.type === "stop") {
    celebration?.stop();
    close();
    return;
  }
  if (message.type === "resize") {
    celebration?.resize(message.width, message.height, message.ratio);
    return;
  }

  const context = message.canvas.getContext("2d", { alpha: true });
  if (!context) {
    postMessage({ type: "complete" });
    return;
  }
  celebration = createCelebration(message.canvas, context, message.palette);
  celebration.resize(message.width, message.height, message.ratio);
  requestAnimationFrame(celebration.animate);
};

export {};
