import { Cell } from "retend";
import type { JSX } from "retend/jsx-runtime";
import classes from "./Viewer.module.css";
import {
  useViewerControls,
  type ViewerAnimation,
  type ViewerTransform,
} from "./useViewerControls";
import { useViewerTransform } from "./useViewerTransform";

export type { ViewerAnimation, ViewerTransform };

export interface ViewerProps {
  children?: JSX.Element;
  /**
   * The transform, when the caller owns it. Each one left out is kept by the
   * viewer itself, starting from its `initial*` value.
   */
  rx?: Cell<number>;
  ry?: Cell<number>;
  rz?: Cell<number>;
  scale?: Cell<number>;
  /** Called with the whole transform whenever dragging, zooming, momentum,
   * auto-rotation or an animation moves it. */
  onTransformChange?: (transform: ViewerTransform) => void;
  /** A transform to ease towards. */
  animateTo?: Cell<ViewerAnimation | null>;
  /** Called when `animateTo` is reached, or a drag cuts it short. */
  onAnimationEnd?: () => void;
  isAutoRotating?: Cell<boolean>;
  isEnabled?: Cell<boolean>;
  class?: unknown;
  sceneClass?: unknown;
  initialRx?: number;
  initialRy?: number;
  initialRz?: number;
  initialScale?: number;
  sensitivity?: number;
  zoomSensitivity?: number;
  damping?: number;
}

export function Viewer(props: ViewerProps) {
  const {
    children,
    animateTo: propsAnimateTo,
    onAnimationEnd,
    isAutoRotating: propsIsAutoRotating,
    isEnabled: propsIsEnabled,
    class: propsClass,
    sceneClass,
    sensitivity = 0.4,
    zoomSensitivity = 0.001,
    damping = 0.92,
  } = props;

  const { rx, ry, rz, scale, setTransform } = useViewerTransform(props);
  const animateTo = propsAnimateTo ?? Cell.source<ViewerAnimation | null>(null);
  const isAutoRotating = propsIsAutoRotating ?? Cell.source(false);
  const isEnabled = propsIsEnabled ?? Cell.source(true);
  const isDragging = Cell.source(false);
  const vx = Cell.source(0);
  const vy = Cell.source(0);

  const transform = Cell.derived(() => {
    return `scale(${scale.get()}) rotateX(${rx.get()}deg) rotateY(${ry.get()}deg) rotateZ(${rz.get()}deg)`;
  });

  const handleAnimationEnd = () => onAnimationEnd?.();

  const {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerLeave,
    handleWheel,
  } = useViewerControls({
    rx,
    ry,
    rz,
    scale,
    setTransform,
    vx,
    vy,
    isDragging,
    animateTo,
    onAnimationEnd: handleAnimationEnd,
    isAutoRotating,
    isEnabled,
    sensitivity,
    zoomSensitivity,
    damping,
  });

  return (
    <div
      class={[
        classes.viewer,
        {
          [classes.viewerDragging]: isDragging,
          [classes.draggable]: isEnabled,
        },
        propsClass,
      ]}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onWheel={handleWheel}
    >
      <div class={[classes.scene, sceneClass]}>
        <div
          style={{
            transform,
            transformStyle: "preserve-3d",
            willChange: "transform",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
