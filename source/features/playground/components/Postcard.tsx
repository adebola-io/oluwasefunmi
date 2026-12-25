import { Cell } from "retend";
import type { CityCard } from "../experiments/postcards/cityCards";
import { Postmark } from "../experiments/postcards/Postmark";
import type { CityTrip } from "../experiments/postcards/useCityTrip";
import { CardPicture } from "./CardPicture";
import { deckleEdge } from "./deckleEdge";
import classes from "./Postcard.module.css";
import type { JSX } from "retend/jsx-runtime";

export interface Transform {
  tx: number;
  ty: number;
  rotate: number;
}

/** Where the cards sit on the page, and how big they are. */
export interface Placement {
  width: number;
  height: number;
  /** How much a picked card grows. */
  pickedScale: number;
  transforms: Transform[];
}

// The card's border and the strip below it, in hundredths of its shorter side.
// The same sizes as in Postcard.module.css.
const MARGIN = 4.6;
const CAPTION = 11.4;

// How far a picked card leans towards the pointer, as the wallet's cards do.
const LEAN = 10;
// A finger that travelled further than this was tilting the card, not tapping.
const TAP_SLOP = 10;

interface PostcardProps {
  card: CityCard;
  index: Cell<number>;
  placement: Cell<Placement>;
  selected: Cell<CityCard | null>;
  /** The way into the picked city, if the picked card has one. */
  trip: Cell<CityTrip | null>;
  /** Every card has landed, and its picture may load. */
  isSettled: Cell<boolean>;
  onSelect: (item: CityCard) => void;
}

/** Leans the picked card towards the pointer, until the city is about to open. */
function useLean(isSelected: Cell<boolean>, isBusy: Cell<boolean>) {
  const tiltRef = Cell.source<HTMLElement | null>(null);

  /** From -1 to 1 each way. Set by hand to spare a re-render. */
  const lean = (x: number, y: number) => {
    const tilt = tiltRef.peek();
    if (!tilt) return;
    tilt.style.setProperty("--lean-x", `${y * LEAN}deg`);
    tilt.style.setProperty("--lean-y", `${-x * LEAN}deg`);
    tilt.style.setProperty("--light-x", `${50 + x * 50}%`);
    tilt.style.setProperty("--light-y", `${50 + y * 50}%`);
  };
  const level = () => lean(0, 0);

  const handleLean = (event: PointerEvent) => {
    if (!isSelected.peek() || isBusy.peek()) return;
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = ((event.clientY - box.top) / box.height) * 2 - 1;
    lean(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
  };

  isBusy.listen((busy) => {
    if (busy) level();
  });

  return { tiltRef, handleLean, level };
}

/**
 * Fetches the 3D code while the pointer is on its way to a click, so it does not
 * arrive during the card's flight.
 */
const fetchStage = () => {
  void import("../experiments/postcards/cities/cityStage");
};

interface CardFaceProps {
  card: CityCard;
  isSelected: Cell<boolean>;
  isSettled: Cell<boolean>;
}

/** The card itself: its picture, its name, and the board they are printed on. */
function CardFace(props: CardFaceProps) {
  const { card, isSelected, isSettled } = props;

  return (
    <div class={classes.card}>
      <div data-picture={isSelected} class={classes.picture}>
        <CardPicture
          src={card.imageUrl}
          fallback={card.fallbackUrl}
          placeholder={card.placeholderGradient}
          mayLoad={isSettled}
        />
      </div>
      <div class={classes.frame} />
      <div class={classes.caption}>
        <span class={classes.name}>{card.name}</span>
        <span class={classes.country}>{card.country}</span>
      </div>
      <div class={classes.finish}>
        <div class={classes.wear} />
      </div>
      <div class={classes.light} />
    </div>
  );
}

export function Postcard(props: PostcardProps) {
  const { card, placement, index, selected, trip, isSettled, onSelect } = props;
  let pressed = { x: 0, y: 0 };

  const isSelected = Cell.derived(() => selected.get()?.name === card.name);
  const isBusy = Cell.derived(() => {
    return isSelected.get() && (trip.get()?.isBusy.get() ?? false);
  });
  const label = Cell.derived(() => {
    if (!isSelected.get()) return card.name;
    const phase = trip.get()?.phase.get();
    if (phase === "ready") return `Enter ${card.name}`;
    return phase === "loading" ? `${card.name}, loading` : card.name;
  });

  const { tiltRef, handleLean, level } = useLean(isSelected, isBusy);

  // Only the resting position, rotation and size are set here; the motion lives
  // in Postcard.module.css.
  const style = Cell.derived((): JSX.StyleValue => {
    const layout = placement.get();
    const resting = layout.transforms[index.get()];

    const width = layout.width * layout.pickedScale;
    const height = layout.height * layout.pickedScale;
    const unit = Math.min(width, height) / 100;
    // The card's own edge is only lightly serrated, the picture's a bit more.
    const cardEdge = deckleEdge({
      width,
      height,
      seed: index.get() + 1,
      tooth: 2.6 * unit,
      depth: 0.8 * unit,
    });
    const picture = {
      width: width - 2 * MARGIN * unit,
      height: height - (MARGIN + CAPTION) * unit,
      seed: index.get() + 101,
      tooth: 3 * unit,
      depth: 1.4 * unit,
    };

    return {
      "--width": `${width}px`,
      "--height": `${height}px`,
      "--card-edge": `path("${cardEdge}")`,
      "--picture-edge": `path("${deckleEdge(picture)}")`,
      "--frame": `path(evenodd, "${cardEdge} ${deckleEdge({ ...picture, offset: MARGIN * unit })}")`,
      "--resting-scale": 1 / layout.pickedScale,
      "--index": index.get(),
      "--tx": `${resting?.tx ?? 0}px`,
      "--ty": `${resting?.ty ?? 0}px`,
      "--rotate": `${resting?.rotate ?? 0}deg`,
    };
  });

  const handlePointerDown = (event: PointerEvent) => {
    pressed = { x: event.clientX, y: event.clientY };
  };

  const handleClick = (event: MouseEvent) => {
    if (!isSelected.peek()) return onSelect(card);
    // detail is 0 when the click came from the keyboard.
    const travelled = Math.hypot(
      event.clientX - pressed.x,
      event.clientY - pressed.y
    );
    if (event.detail > 0 && travelled > TAP_SLOP) return;
    trip.peek()?.enter();
  };

  return (
    <button
      type="button"
      aria-label={label}
      data-selected={isSelected}
      data-busy={isBusy}
      class={classes.postcard}
      onClick={handleClick}
      onPointerEnter={fetchStage}
      onPointerDown={handlePointerDown}
      onPointerMove={handleLean}
      onPointerLeave={level}
      onPointerCancel={level}
      style={style}
    >
      <div ref={tiltRef} data-card={isSelected} class={classes.tilt}>
        <CardFace card={card} isSelected={isSelected} isSettled={isSettled} />
        <Postmark name={card.name} country={card.country} trip={trip} />
      </div>
    </button>
  );
}
