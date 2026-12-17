import { useRouteQuery, type RouteComponent } from "retend/router";
import { PlaygroundLayout } from "@/features/playground/components/PlaygroundLayout";
import { Cell, For } from "retend";
import { useWindowSize } from "retend-utils/hooks";
import { postcards } from "../data/postcards";
import { Postcard, type Placement } from "../components/Postcard";
import { ClientOnly } from "retend-server";

interface Point {
  x: number;
  y: number;
}

function getRandomPointInAnnulus(center: Point, minRadius: number): Point {
  const angle = Math.random() * 2 * Math.PI;
  const radius = minRadius + Math.random() * minRadius;
  return {
    x: center.x + Math.cos(angle) * radius,
    y: center.y + Math.sin(angle) * radius,
  };
}

function isWithinBounds(point: Point, width: number, height: number): boolean {
  return point.x >= 0 && point.x < width && point.y >= 0 && point.y < height;
}

function isFarEnough(
  point: Point,
  grid: (Point | null)[],
  gridWidth: number,
  gridHeight: number,
  minDistance: number,
  cellSize: number
): boolean {
  const cellX = Math.floor(point.x / cellSize);
  const cellY = Math.floor(point.y / cellSize);
  const searchRadius = Math.ceil(minDistance / cellSize);

  for (let dy = -searchRadius; dy <= searchRadius; dy++) {
    for (let dx = -searchRadius; dx <= searchRadius; dx++) {
      const nx = cellX + dx;
      const ny = cellY + dy;

      if (nx < 0 || nx >= gridWidth || ny < 0 || ny >= gridHeight) continue;

      const neighbor = grid[ny * gridWidth + nx];
      if (neighbor === null) continue;

      const distSq = (point.x - neighbor.x) ** 2 + (point.y - neighbor.y) ** 2;
      if (distSq < minDistance * minDistance) return false;
    }
  }
  return true;
}

function poissonDiskSampling(
  width: number,
  height: number,
  minDistance: number,
  maxAttempts = 30
): Point[] {
  const cellSize = minDistance / Math.sqrt(2);
  const gridWidth = Math.ceil(width / cellSize);
  const gridHeight = Math.ceil(height / cellSize);
  const grid: (Point | null)[] = Array.from(
    { length: gridWidth * gridHeight },
    () => null
  );

  const points: Point[] = [];
  const active: Point[] = [];

  const start: Point = {
    x: width / 2 + (Math.random() - 0.5) * minDistance,
    y: height / 2 + (Math.random() - 0.5) * minDistance,
  };

  points.push(start);
  active.push(start);
  grid[
    Math.floor(start.y / cellSize) * gridWidth + Math.floor(start.x / cellSize)
  ] = start;

  while (active.length > 0 && points.length < 1000) {
    const idx = Math.floor(Math.random() * active.length);
    const point = active[idx];
    let found = false;

    for (let i = 0; i < maxAttempts; i++) {
      const candidate = getRandomPointInAnnulus(point, minDistance);

      if (!isWithinBounds(candidate, width, height)) continue;

      if (
        isFarEnough(
          candidate,
          grid,
          gridWidth,
          gridHeight,
          minDistance,
          cellSize
        )
      ) {
        points.push(candidate);
        active.push(candidate);
        grid[
          Math.floor(candidate.y / cellSize) * gridWidth +
            Math.floor(candidate.x / cellSize)
        ] = candidate;
        found = true;
        break;
      }
    }

    if (!found) active.splice(idx, 1);
  }

  return points;
}

function generateTransforms(
  count: number,
  width: number,
  height: number,
  minDistance: number,
  postcardWidth: number,
  postcardHeight: number
) {
  const points = poissonDiskSampling(
    width - postcardWidth,
    height - postcardHeight,
    minDistance
  ).slice(0, count);
  const cx = width / 2;
  const cy = height / 2;

  return points.map((p) => {
    return {
      tx: p.x + postcardWidth / 2 - cx,
      ty: p.y + postcardHeight / 2 - cy,
      rotate: Math.random() * 40 - 20,
    };
  });
}

// A card takes the window's proportions, but only within the two shapes a
// postcard comes in. Past 4:3 or 3:4 it holds that shape, so a wide monitor or
// a tall phone gets proper cards instead of slivers — and those two shapes are
// the ones the stamp outline is drawn for, so the perforations never stretch.
const WIDEST_CARD = 4 / 3;
const TALLEST_CARD = 3 / 4;

function createArrangement(width: number, height: number): Placement {
  const ratio = Math.min(Math.max(width / height, TALLEST_CARD), WIDEST_CARD);
  // The long side is sized the way it always was; the ratio only decides how
  // the other side comes off it.
  const longSide = Math.max(
    Math.min(
      Math.sqrt((width * height * 0.5) / (postcards.length * 0.8)),
      Math.min(height * 0.25, width * 0.28)
    ),
    Math.min(width, height) * 0.16
  );
  const postcardWidth = ratio >= 1 ? longSide : longSide * ratio;
  const postcardHeight = ratio >= 1 ? longSide / ratio : longSide;
  let minDistance = Math.hypot(postcardWidth, postcardHeight);
  let transforms = generateTransforms(
    postcards.length,
    width,
    height,
    minDistance,
    postcardWidth,
    postcardHeight
  );

  while (transforms.length < postcards.length) {
    minDistance *= 0.9;
    transforms = generateTransforms(
      postcards.length,
      width,
      height,
      minDistance,
      postcardWidth,
      postcardHeight
    );
  }

  return { width: postcardWidth, height: postcardHeight, transforms };
}

interface WindowSize {
  windowWidth: number;
  windowHeight: number;
}

let previous: WindowSize | null = null;
let arrangement: Placement | null = null;

// Re-scattering on every pixel of a window drag would be chaos, so the cards
// keep their arrangement until the window has changed shape by a fair amount —
// which is what a rotation or a new window does.
function getArrangement(width: number, height: number) {
  const keeps =
    previous !== null &&
    arrangement !== null &&
    Math.abs(previous.windowWidth - width) < width * 0.1 &&
    Math.abs(previous.windowHeight - height) < height * 0.1;

  if (!keeps) {
    previous = { windowWidth: width, windowHeight: height };
    arrangement = createArrangement(width, height);
  }
  return arrangement!;
}

const Postcards: RouteComponent = () => {
  const { width, height } = useWindowSize();
  const layout = Cell.derived(() =>
    getArrangement(width.get() || 1200, height.get() || 800)
  );
  const query = useRouteQuery();
  const selectedPostcardName = query.get("Selected");
  const selected = Cell.derived(() => {
    if (!selectedPostcardName.get()) return null;
    return postcards.find((s) => s.name === selectedPostcardName.get()) || null;
  });

  const handleSelect = (postcard: (typeof postcards)[number]) => {
    query.set("Selected", postcard.name);
  };

  const handleOutsideClick = () => {
    query.delete("Selected");
  };

  return (
    <PlaygroundLayout title="Postcards">
      <ClientOnly>
        <div
          class={[
            "w-screen h-screen overflow-hidden grid place-items-center *:[grid-area:1/1]",
            "before:bg-black before:z-95 before:absolute before:top-0 before:left-0 before:size-full before:opacity-0",
            "before:will-change-[opacity] before:pointer-events-none",
            "before:transition-opacity before:duration-500 before:ease-[cubic-bezier(0.32,0.72,0,1)]",
            { "before:opacity-80 before:pointer-events-auto!": selected },
          ]}
          onClick--self={handleOutsideClick}
        >
          {For(postcards, (postcard, index) => {
            return (
              <Postcard
                index={index}
                {...postcard}
                placement={layout}
                selected={selected}
                onSelect={handleSelect}
              />
            );
          })}
        </div>
      </ClientOnly>
    </PlaygroundLayout>
  );
};

export default Postcards;
