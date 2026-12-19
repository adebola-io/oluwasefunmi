import { Cell, onConnected } from "retend";
import { type Stage, TrainRenderer } from "./renderer";
import { STOPS } from "./worlds";

export type { Stage };

/** The finger that is turning the view, and where it was last. */
interface Drag {
  id: number;
  x: number;
  y: number;
}

/** Everything that moves: getting on and off, and going through tunnels. */
export function useJourney() {
  const stage = Cell.source<Stage>("toy");
  const world = Cell.source(0);
  const isHeld = Cell.source(false);
  const pointerActive = Cell.source(false);
  // True when the browser cannot give the canvas a WebGL context at all.
  const isUnsupported = Cell.source(false);

  const canvasRef = Cell.source<HTMLCanvasElement | null>(null);
  let renderer: TrainRenderer | null = null;

  // Which passenger car you are in and which of its windows you came through,
  // so stepping off flies back out the exact same way.
  let boardedCar = 0;
  let boardedWindow = 1;

  let drag: Drag | null = null;

  /** The tunnel leads to the next world in order, and from the last to Home. */
  const headOnwards = () => {
    const next = (world.peek() + 1) % STOPS.length;
    // While developing, `?stop=moon` goes straight from Home to that world.
    if (import.meta.env.DEV && next === 1) {
      const wanted = new URLSearchParams(location.search).get("stop");
      const index = STOPS.findIndex(({ id }) => id === wanted);
      if (index > 0) return renderer?.setNext(index);
    }
    renderer?.setNext(next);
  };

  /** Stops the train, or sets it off again. */
  const toggleHold = () => {
    if (stage.peek() !== "inside") return;
    isHeld.set(!isHeld.peek());
    renderer?.setHeld(isHeld.peek());
  };

  const ride = async (direction: "in" | "out") => {
    if (!renderer) return;
    Cell.batch(() => {
      stage.set("moving");
      isHeld.set(false);
      pointerActive.set(false);
    });
    // Start streaming the first landscape only once the user actually boards,
    // keeping toy-view initial load & VRAM at zero landscape overhead.
    if (direction === "in") headOnwards();
    await renderer.startRide(direction, boardedCar, boardedWindow);
    stage.set(direction === "in" ? "inside" : "toy");
    if (direction === "out") {
      world.set(0);
      renderer.releaseWorlds();
    } else {
      headOnwards();
    }
  };

  /** Get into one of the passenger cars through a specific window. */
  const board = (carIndex: number, windowIndex = 1) => {
    if (stage.peek() !== "toy") return;
    boardedCar = carIndex;
    boardedWindow = windowIndex;
    void ride("in");
  };

  const stepOff = () => {
    if (stage.peek() === "inside") void ride("out");
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (!renderer) return;
    const current = stage.peek();
    // A finger has nothing to hover with.
    if (event.pointerType !== "touch") {
      renderer.setHoverPoint({ x: event.clientX, y: event.clientY });
    }
    if (current === "inside") {
      if (event.pointerType === "mouse") {
        renderer.lookTowards(event.clientX, event.clientY);
      } else if (drag?.id === event.pointerId) {
        renderer.lookBy(event.clientX - drag.x, event.clientY - drag.y);
        drag.x = event.clientX;
        drag.y = event.clientY;
      }
    }
  };

  const handlePointerLeave = () => renderer?.setHoverPoint(null);

  const handlePointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" || !event.isPrimary) return;
    if (stage.peek() !== "inside") return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    renderer?.setDragging(true);
  };

  const handlePointerEnd = (event: PointerEvent) => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    renderer?.setDragging(false);
  };

  const handleClick = (event: MouseEvent) => {
    if (!renderer) return;
    if (stage.peek() !== "toy") return;
    const hit = renderer.pickToy(event.clientX, event.clientY);
    if (hit) board(hit.carIndex, hit.windowIndex);
  };

  onConnected(canvasRef, () => {
    const canvas = canvasRef.peek();
    if (!canvas) return;
    // The renderer throws if WebGL is switched off or missing. Say so on the
    // page instead of leaving it blank.
    const createRenderer = () => {
      try {
        const created = new TrainRenderer(canvas);
        created.onWorldChange = (index) => {
          world.set(index);
          headOnwards();
        };
        created.onHoverChange = (isOverTrain) => {
          pointerActive.set(isOverTrain);
        };
        return created;
      } catch {
        isUnsupported.set(true);
        return null;
      }
    };
    renderer = createRenderer();

    const handleContextRestored = () => {
      renderer?.destroy();
      renderer = createRenderer();
      const currentStage = stage.peek() === "moving" ? "toy" : stage.peek();
      stage.set(currentStage);
      renderer?.restoreState(currentStage);
      Cell.batch(() => {
        isHeld.set(false);
        world.set(0);
      });
      if (currentStage === "inside") headOnwards();
    };
    canvas.addEventListener("webglcontextrestored", handleContextRestored);

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") stepOff();
    };
    window.addEventListener("keydown", handleKey);

    return () => {
      canvas.removeEventListener("webglcontextrestored", handleContextRestored);
      window.removeEventListener("keydown", handleKey);
      renderer?.destroy();
      renderer = null;
    };
  });

  return {
    stage,
    world,
    isHeld,
    pointerActive,
    isUnsupported,
    canvasRef,
    toggleHold,
    board,
    stepOff,
    handlePointerDown,
    handlePointerMove,
    handlePointerLeave,
    handlePointerEnd,
    handleClick,
  };
}
