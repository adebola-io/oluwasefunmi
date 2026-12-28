import type { RouteComponent } from "retend/router";
import { useBackNavigation } from "@/components/layout/useBackNavigation";
import { PlaygroundLayout } from "@/features/playground/components/PlaygroundLayout";
import { Cell, For, If, onSetup } from "retend";
import { useWindowSize } from "retend-utils/hooks";
import { Postcard, type Placement } from "../components/Postcard";
import { ClientOnly } from "retend-server";
import { SITE_URL } from "@/shared/constants";
import cardClasses from "../components/Postcard.module.css";
import { cityCards as cards, type CityCard } from "./postcards/cityCards";
import { CityCredits } from "./postcards/CityCredits";
import { CityWindow } from "./postcards/CityWindow";
import { FireworksButton } from "./postcards/FireworksButton";
import { NightButton } from "./postcards/NightButton";
import { type CardAddress, useCardAddress } from "./postcards/useCardAddress";
import { type CityTrip, useCityTrip } from "./postcards/useCityTrip";
import { useEntrance } from "./postcards/useEntrance";

/** The numbers from 0 up to a count, in random order. */
function shuffled(count: number) {
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** How many cards go in each row, with the fuller rows in the middle. */
function getRows(count: number, across: number, down: number) {
  const total = Math.max(1, Math.round(Math.sqrt((count * down) / across)));
  const rows = Array.from({ length: total }, () => Math.floor(count / total));
  const fromMiddle = rows
    .map((_, row) => row)
    .sort(
      (a, b) => Math.abs(a - (total - 1) / 2) - Math.abs(b - (total - 1) / 2)
    );
  for (let i = 0; i < count % total; i++) rows[fromMiddle[i]]++;
  return rows;
}

// How far a card may stray from its place, as a share of its own size, on top
// of whatever room there is around it.
const STRAY = 0.1;

/**
 * Drops the cards loosely over the whole window. Each has a place of its own to
 * land near, so no side of the page is left empty, and which card gets which
 * place changes every time.
 */
function scatter(
  width: number,
  height: number,
  postcardWidth: number,
  postcardHeight: number
) {
  const rows = getRows(
    cards.length,
    width / postcardWidth,
    height / postcardHeight
  );
  const nudge = (room: number, size: number) => {
    const most = Math.max(0, room - size) * 0.4 + size * STRAY;
    return (Math.random() * 2 - 1) * most;
  };
  // Keeps most of a card on the page.
  const hold = (value: number, limit: number, size: number) => {
    const edge = Math.max(0, limit / 2 - size * 0.5);
    return Math.min(edge, Math.max(-edge, value));
  };

  const places = rows.flatMap((inRow, row) => {
    const cellWidth = width / inRow;
    const cellHeight = height / rows.length;
    return Array.from({ length: inRow }, (_, column) => {
      const x = (column + 0.5) * cellWidth - width / 2;
      const y = (row + 0.5) * cellHeight - height / 2;
      return {
        tx: hold(x + nudge(cellWidth, postcardWidth), width, postcardWidth),
        ty: hold(y + nudge(cellHeight, postcardHeight), height, postcardHeight),
        rotate: Math.random() * 32 - 16,
      };
    });
  });
  return shuffled(places.length).map((place) => places[place]);
}

// A card takes the window's proportions, but never past 7 by 5 inches either
// way up, which is a shape postcards really come in. A wide monitor or a tall
// phone then gets proper cards instead of slivers.
const WIDEST_CARD = 7 / 5;
const TALLEST_CARD = 5 / 7;

function createArrangement(width: number, height: number): Placement {
  const ratio = Math.min(Math.max(width / height, TALLEST_CARD), WIDEST_CARD);
  // The long side is sized the way it always was; the ratio only decides how
  // the other side comes off it.
  const longSide = Math.max(
    Math.min(
      Math.sqrt((width * height * 0.5) / (cards.length * 0.8)),
      Math.min(height * 0.36, width * 0.32)
    ),
    Math.min(width, height) * 0.16
  );
  const postcardWidth = ratio >= 1 ? longSide : longSide * ratio;
  const postcardHeight = ratio >= 1 ? longSide / ratio : longSide;
  const transforms = scatter(width, height, postcardWidth, postcardHeight);

  // On a narrow screen the usual growth still leaves a small card, so there it
  // grows until it nearly spans the screen.
  const pickedScale =
    width < 600 ? Math.max(2.5, (width * 0.8) / postcardWidth) : 2.1;

  return {
    width: postcardWidth,
    height: postcardHeight,
    pickedScale,
    transforms,
  };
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

/** The picked card, and the picture on it. */
function findCard() {
  const card = document.querySelector<HTMLElement>("[data-card]");
  const picture = card?.querySelector<HTMLElement>("[data-picture]");
  return card && picture ? { card, picture } : null;
}

interface CityTripProps {
  card: CityCard;
  address: CardAddress;
  hasFoundNight: Cell<boolean>;
  onFindNight: () => void;
  hasFoundFireworks: Cell<boolean>;
  onFindFireworks: () => void;
  onStart: (trip: CityTrip | null) => void;
}

/** Lives as long as a city's card is picked; its city is let go with it. */
function CityTripView(props: CityTripProps) {
  const { card, address, hasFoundNight, onFindNight, onStart } = props;
  const { hasFoundFireworks, onFindFireworks } = props;
  const hasNight = card.city.hasNight === true;
  const trip = useCityTrip({
    city: card.city,
    findCard,
    hasFoundNight,
    onFindNight,
    onFindFireworks,
    isWanted: address.isOpen,
    onEnter: address.open,
    onLeave: address.close,
  });
  onSetup(() => {
    onStart(trip);
    return () => onStart(null);
  });
  return (
    <>
      <CityWindow name={card.name} trip={trip} />
      {If(hasNight, () => (
        <>
          <NightButton name={card.name} trip={trip} />
          <FireworksButton hasFoundFireworks={hasFoundFireworks} trip={trip} />
        </>
      ))}
      <CityCredits credits={card.city.credits} trip={trip} />
    </>
  );
}

/** The way back, one step at a time: the city, then the card, then the page. */
function useWayBack(trip: Cell<CityTrip | null>, putDown: () => void) {
  const back = useBackNavigation("/");
  const isInside = Cell.derived(() => trip.get()?.phase.get() === "inside");
  const backLabel = Cell.derived(() => {
    if (isInside.get()) return "back to the card";
    return trip.get() ? "back to the cards" : back.label.get();
  });

  const stepOut = () => {
    const phase = trip.peek()?.phase.peek();
    if (phase === "inside") trip.peek()?.leave();
    else if (!phase || ["loading", "ready", "failed"].includes(phase)) {
      putDown();
    }
  };
  const handleBack = () => {
    if (trip.peek()) stepOut();
    else return back.goBack();
  };

  onSetup(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") stepOut();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });

  return { backLabel, handleBack };
}

const Postcards: RouteComponent = () => {
  const trip = Cell.source<CityTrip | null>(null);
  // Whoever has seen one city by night knows where the moon is, so the hint
  // stays away from then on.
  const hasFoundNight = Cell.source(false);
  const hasFoundFireworks = Cell.source(false);
  const { width, height } = useWindowSize();
  const address = useCardAddress();
  const tableRef = Cell.source<HTMLElement | null>(null);
  const phase = useEntrance(tableRef);
  const isSettled = Cell.derived(() => phase.get() === "settled");
  const layout = Cell.derived(() =>
    getArrangement(width.get() || 1200, height.get() || 800)
  );
  const selected = Cell.derived(() => {
    return cards.find((s) => s.name === address.picked.get()) ?? null;
  });

  const handleSelect = (postcard: CityCard) => address.pick(postcard.name);

  // A stray tap must not undo a city that is opening or closing.
  const handleTableTap = () => {
    if (!trip.peek()?.isBusy.peek()) void address.putDown();
  };

  const handleFindNight = () => hasFoundNight.set(true);
  const handleFindFireworks = () => hasFoundFireworks.set(true);

  const { backLabel, handleBack } = useWayBack(trip, address.putDown);

  return (
    <PlaygroundLayout
      title="Postcards"
      backLabel={backLabel}
      onBack={handleBack}
    >
      <ClientOnly>
        <div
          ref={tableRef}
          data-phase={phase}
          class={[
            cardClasses.table,
            "w-screen h-screen overflow-hidden grid place-items-center *:[grid-area:1/1]",
            "before:bg-black before:z-95 before:absolute before:top-0 before:left-0 before:size-full before:opacity-0",
            "before:will-change-[opacity] before:pointer-events-none",
            "before:transition-opacity before:duration-500 before:ease-[cubic-bezier(0.32,0.72,0,1)]",
            { "before:opacity-80 before:pointer-events-auto!": selected },
          ]}
          onClick--self={handleTableTap}
        >
          {For(cards, (card, index) => {
            return (
              <Postcard
                card={card}
                index={index}
                placement={layout}
                selected={selected}
                trip={trip}
                isSettled={isSettled}
                onSelect={handleSelect}
              />
            );
          })}
          {If(selected, (card) => (
            <CityTripView
              card={card}
              address={address}
              hasFoundNight={hasFoundNight}
              hasFoundFireworks={hasFoundFireworks}
              onFindNight={handleFindNight}
              onFindFireworks={handleFindFireworks}
              onStart={(next) => trip.set(next)}
            />
          ))}
        </div>
      </ClientOnly>
    </PlaygroundLayout>
  );
};

const DESCRIPTION =
  "Hand-drawn postcards from ten cities, scattered on a table.";

Postcards.metadata = () => ({
  title: "Postcards | Playground",
  description: DESCRIPTION,
  ogTitle: "Postcards | Playground",
  ogDescription: DESCRIPTION,
  ogImage: `${SITE_URL}/og/postcards.png`,
  twitterTitle: "Postcards | Playground",
  twitterDescription: DESCRIPTION,
  twitterImage: `${SITE_URL}/og/postcards.png`,
  viewport: "width=device-width, initial-scale=1.0",
});

export default Postcards;
