import { Cell } from "retend";
import type { ViewerTransform } from "./useViewerControls";

interface UseViewerTransformParams {
  rx?: Cell<number>;
  ry?: Cell<number>;
  rz?: Cell<number>;
  scale?: Cell<number>;
  initialRx?: number;
  initialRy?: number;
  initialRz?: number;
  initialScale?: number;
  onTransformChange?: (transform: ViewerTransform) => void;
}

/**
 * The viewer's transform. Each part the caller passes in is the caller's;
 * the viewer reads it and reports changes through `onTransformChange`. Each
 * part left out is kept here, starting from its `initial*` value.
 */
export function useViewerTransform(params: UseViewerTransformParams) {
  const {
    initialRx = 0,
    initialRy = 0,
    initialRz = 0,
    initialScale = 1,
    onTransformChange,
  } = params;
  const ownRx = Cell.source(initialRx);
  const ownRy = Cell.source(initialRy);
  const ownRz = Cell.source(initialRz);
  const ownScale = Cell.source(initialScale);
  const rx = params.rx ?? ownRx;
  const ry = params.ry ?? ownRy;
  const rz = params.rz ?? ownRz;
  const scale = params.scale ?? ownScale;

  const setTransform = (patch: Partial<ViewerTransform>) => {
    const next: ViewerTransform = {
      rx: patch.rx ?? rx.get(),
      ry: patch.ry ?? ry.get(),
      rz: patch.rz ?? rz.get(),
      scale: patch.scale ?? scale.get(),
    };
    Cell.batch(() => {
      if (!params.rx) ownRx.set(next.rx);
      if (!params.ry) ownRy.set(next.ry);
      if (!params.rz) ownRz.set(next.rz);
      if (!params.scale) ownScale.set(next.scale);
    });
    onTransformChange?.(next);
  };

  return { rx, ry, rz, scale, setTransform };
}
