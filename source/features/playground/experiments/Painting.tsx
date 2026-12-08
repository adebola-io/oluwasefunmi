import { getPaintingImage } from "@/features/playground/data/paintingImages";
import type { Painting } from "@/features/playground/types";
import { paintings } from "@/features/playground/data/paintings";
import { Cell, onSetup } from "retend";
import { useDerivedValue } from "retend-utils/hooks";
import type { JSX } from "retend/jsx-runtime";

interface PaintingFrameProps {
  id: string;
  data: Painting;
  staggerIndex?: JSX.ValueOrCell<number>;
  selectedPainting?: Cell<Painting | null>;
}

/**
 * A frame component for displaying a painting.
 * Handles loading state and displays the painting with a gradient background.
 */
export function PaintingFrame(props: PaintingFrameProps) {
  const { id, data, staggerIndex, selectedPainting } = props;

  const loading = Cell.source(false);
  const loaded = Cell.source(false);

  const staggerIndexCell = useDerivedValue(staggerIndex ?? 0);
  const src = Cell.derived(() => getPaintingImage(data.id));
  const imageVisible = Cell.derived(() => loaded.get());
  const imageSrc = Cell.derived(() => {
    if (!loading.get()) return;

    // Use high-quality image if this painting is selected
    const isSelected = selectedPainting?.get()?.id === data.id;
    return isSelected ? src.get().default : src.get().small;
  });
  const gradient = Cell.derived(() => src.get().gradient);
  const aspectRatio = Cell.derived(() => src.get().aspectRatio);
  const isHidden = Cell.derived(() => !imageVisible.get());

  onSetup(() => {
    const stagger = staggerIndexCell.get();
    const timeout = window.setTimeout(
      () => {
        loading.set(true);
      },
      stagger * 20 + 50
    );
    return () => window.clearTimeout(timeout);
  });

  return (
    <div
      id={id}
      class={[
        // Sized from the known aspect ratio rather than from the <img>, so
        // the frame is fully formed before its image loads. max-w-full keeps
        // the previous cap: landscape paintings stay within the square slot
        // and are cropped by object-cover.
        "h-full w-auto max-w-full border border-blue-200 rounded-xl overflow-hidden bg-center bg-cover transition-colors duration-300",
      ]}
      style={{
        backgroundImage: gradient,
        aspectRatio,
      }}
    >
      <img
        draggable={false}
        class={[
          "size-full pointer-events-none object-cover transition-opacity duration-300",
          {
            "opacity-0": isHidden,
            "opacity-100": imageVisible,
          },
        ]}
        src={imageSrc}
        alt={data.title}
        onLoad={() => loaded.set(true)}
      />
    </div>
  );
}

interface PaintingImageProps {
  data: Painting;
  index: Cell<number>;
  selectedPainting: Cell<Painting | null>;
}

/**
 * Wheel-specific wrapper that applies 3D transforms.
 * Hosts the PaintingFrame component.
 */
export const PaintingImage = (props: PaintingImageProps) => {
  const { data, index, selectedPainting } = props;
  const initialAnimation = Cell.source(true);

  const offsetDistance = Cell.derived(() => {
    return `${(index.get() / paintings.length) * -100}%`;
  });
  const offsetDistanceEnd = Cell.derived(() => {
    return `${(index.get() / paintings.length) * -100 - 100}%`;
  });
  const isNotSelected = Cell.derived(() => {
    const selectedPaintingValue = selectedPainting.get();
    return selectedPaintingValue !== null && selectedPaintingValue !== data;
  });

  const handleAnimationEnd = () => {
    initialAnimation.set(false);
  };

  return (
    <li
      class={[
        "grid place-items-center",
        "relative h-[17dvw] md:h-[14dvw] w-auto aspect-square select-none transform-3d",
        "[-webkit-user-drag:none] [grid-area:1/1] [offset-path:var(--offset-path)]",
        "group duration-500 origin-center ease-in-out transition-opacity will-change-[opacity]",
        "transform-[rotateX(-90deg)_rotateY(90deg)]",
        {
          "animate-offset-path": initialAnimation,
          "opacity-0": isNotSelected,
        },
      ]}
      style={{ "--offset-distance-end": offsetDistanceEnd, offsetDistance }}
      onAnimationEnd={handleAnimationEnd}
    >
      <PaintingFrame
        id={`painting-frame-${data.id}`}
        data={data}
        staggerIndex={index}
        selectedPainting={selectedPainting}
      />
    </li>
  );
};
