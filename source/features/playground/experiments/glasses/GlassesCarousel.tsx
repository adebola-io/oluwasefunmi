import type { Glassview } from "@/features/playground/data/glassViews";
import { Cell, For } from "retend";
import { glassViews } from "../../data/glassViews";
import { Glass } from "./Glass";
import classes from "./Glass.module.css";

interface GlassesCarouselProps {
  expanded: Cell<boolean>;
  selected: Cell<Glassview>;
  programmaticScrollTarget: Cell<number | null>;
  ref: Cell<HTMLOListElement | null>;
  getSelectedIndex: () => number;
  onSelect: (glassView: Glassview) => void;
  /** Called once a programmatic scroll has reached its target. */
  onProgrammaticScrollEnd: () => void;
}

export function GlassesCarousel(props: GlassesCarouselProps) {
  const {
    expanded,
    selected,
    programmaticScrollTarget,
    ref,
    getSelectedIndex,
    onSelect,
    onProgrammaticScrollEnd,
  } = props;
  const handleScroll = (event: Event) => {
    const container = event.currentTarget as HTMLOListElement;
    const closestIndex = getClosestGlassViewIndex(
      container,
      getSelectedIndex()
    );
    const scrollTarget = programmaticScrollTarget.peek();
    if (scrollTarget !== null) {
      if (closestIndex === scrollTarget) {
        onProgrammaticScrollEnd();
      }

      return;
    }

    const closestGlassView = glassViews[closestIndex];

    if (closestGlassView.id !== selected.peek().id) {
      onSelect(closestGlassView);
    }
  };

  return (
    <ol
      ref={ref}
      class={[
        "flex w-screen h-screen items-center overflow-x-scroll overflow-y-clip gap-15 snap-always snap-x snap-mandatory scroll-smooth [scrollbar-color:#3d3d3c_black]",
        "before:block before:-mr-15 before:h-full before:min-w-[33dvw] before:snap-start",
        "after:block after:-mr-15 after:h-full after:min-w-[33dvw] after:snap-end",
        { "overflow-hidden!": expanded },
      ]}
      onScroll={handleScroll}
    >
      {For(glassViews, (glassView, index) => {
        return (
          <li
            data-glass-view-index={index}
            class={["snap-center", classes.carouselItem]}
            style={{ "--glass-item-index": index }}
          >
            <Glass
              selected={selected}
              expanded={expanded}
              glassView={glassView}
            />
          </li>
        );
      })}
    </ol>
  );
}

function getClosestGlassViewIndex(
  container: HTMLOListElement,
  fallback: number
) {
  const containerCenter = container.scrollLeft + container.clientWidth / 2;
  let closestIndex = fallback;
  let closestDistance = Infinity;

  Array.from(container.children).forEach((child) => {
    if (!(child instanceof HTMLElement)) return;

    const index = Number(child.dataset.glassViewIndex);
    if (Number.isNaN(index)) return;

    const childCenter = child.offsetLeft + child.offsetWidth / 2;
    const distance = Math.abs(containerCenter - childCenter);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestIndex = index;
    }
  });

  return closestIndex;
}
