import { Cell, onConnected } from "retend";
import type { City } from "./cities/city";
import type { CardLayers, CityStage } from "./cities/cityStage";
import { askEarly, isShortOfData } from "./cities/early";
import { useNewYear } from "./fireworks/useNewYear";

export type TripPhase =
  | "loading"
  | "ready"
  | "opening"
  | "inside"
  | "leaving"
  | "failed";

// The card takes 450ms to reach the middle. The heavy work waits for it, so
// the flight stays smooth; the first files are on their way by then.
const CARD_ARRIVES = 480;
// How long the card takes to come level, with its light and postmark gone.
const CARD_LEVELS = 260;
const REST_FOLLOWS = 350;

const wait = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

interface CityTripOptions {
  city: City;
  /** The picked card, and the picture on it. */
  findCard: () => CardLayers | null;
  /** Whether this visitor has asked for night before, in any city. */
  hasFoundNight: Cell<boolean>;
  onFindNight: () => void;
  onFindFireworks: () => void;
  /** Whether the address says to be in the city. The trip follows it. */
  isWanted: Cell<boolean>;
  onEnter: () => void;
  onLeave: () => void;
}

/**
 * Everything between picking a city's card and putting it down again: loading
 * behind the card, opening into the city, and coming back.
 */
export function useCityTrip(options: CityTripOptions) {
  const { city, findCard, hasFoundNight } = options;
  const { onFindNight, onFindFireworks } = options;
  const { isWanted, onEnter, onLeave } = options;
  const phase = Cell.source<TripPhase>("loading");
  const progress = Cell.source(0);
  const isNight = Cell.source(false);
  // True while the night is being fetched.
  const isLighting = Cell.source(false);
  const isNightReady = Cell.source(false);
  const isDayComplete = Cell.source(false);
  const isNewYear = useNewYear(city.timeZone);
  // The new year is on there, the night is here, and so is all they need.
  const areFireworksReady = Cell.source(false);
  const isCelebrating = Cell.source(false);
  // Someone who taps before the city is ready is let in as soon as it is.
  const isWaiting = Cell.derived(() => {
    if (!isWanted.get()) return false;
    return ["loading", "ready", "opening"].includes(phase.get());
  });
  /** The night is here, and this visitor does not know about it yet. */
  const isNightWaiting = Cell.derived(() => {
    return isNightReady.get() && !hasFoundNight.get();
  });
  // From here on the card must lie still: its picture is about to leave it.
  const isBusy = Cell.derived(() => {
    if (phase.get() === "ready") return isWaiting.get();
    return !["loading", "failed"].includes(phase.get());
  });

  const canvasRef = Cell.source<HTMLCanvasElement | null>(null);
  let stage: CityStage | null = null;
  let isLevelling = false;

  const open = async () => {
    if (isLevelling) return;
    isLevelling = true;
    await wait(CARD_LEVELS);
    isLevelling = false;
    if (!stage || phase.peek() !== "ready" || !isWanted.peek()) return;
    phase.set("opening");
    await stage.enter();
    phase.set("inside");
    follow();
  };

  const close = async () => {
    if (!stage) return;
    Cell.batch(() => {
      phase.set("leaving");
      isNight.set(false);
      isLighting.set(false);
      isCelebrating.set(false);
    });
    await stage.leave();
    phase.set("ready");
    follow();
  };

  /**
   * Goes where the address says, once whatever is moving has come to rest: back
   * may well be pressed while the city is still opening.
   */
  const follow = () => {
    if (isWanted.peek() && phase.peek() === "ready") void open();
    if (!isWanted.peek() && phase.peek() === "inside") void close();
  };
  isWanted.listen(follow);

  const enter = () => {
    if (["loading", "ready"].includes(phase.peek())) onEnter();
  };

  const prepareNight = () => {
    if (phase.peek() !== "inside") return;
    // If this fails, pressing the button tries again.
    stage?.prepareNight().catch(() => undefined);
  };

  /** Quietly, once there is a night for them to be seen in. */
  const prepareFireworks = () => {
    if (!isNewYear.peek() || !isNightReady.peek() || !stage) return;
    stage.prepareFireworks().then(
      () => areFireworksReady.set(true),
      // A city without fireworks is still a city: the button stays away.
      () => undefined
    );
  };
  isNewYear.listen(prepareFireworks);
  isNightReady.listen(prepareFireworks);

  const stopFireworks = () => {
    stage?.stopFireworks();
    isCelebrating.set(false);
  };

  /** Lets night fall if it is still day, and then lets them off. */
  const toggleFireworks = async () => {
    if (phase.peek() !== "inside" || !stage) return;
    if (isCelebrating.peek()) return stopFireworks();
    stage.wakeSound();
    onFindFireworks();
    isCelebrating.set(true);
    const isDark = isNight.peek();
    if (!isDark) await toggleNight();
    // Changed their mind, left, or the night did not come after all.
    if (!isCelebrating.peek() || !isNight.peek()) {
      return isCelebrating.set(false);
    }
    await stage?.startFireworks(isDark);
  };

  const toggleNight = async () => {
    if (phase.peek() !== "inside" || !stage) return;
    const wanted = !isNight.peek();
    if (!wanted && isCelebrating.peek()) stopFireworks();
    Cell.batch(() => {
      isNight.set(wanted);
      isLighting.set(wanted);
      onFindNight();
    });
    try {
      await stage.setNight(wanted);
    } catch (error) {
      console.warn("Night did not load", error);
      isNight.set(false);
    }
    if (isNight.peek() === wanted) isLighting.set(false);
  };

  onConnected(canvasRef, (canvas) => {
    let isGone = false;
    const { callOff } = askEarly([city.drawing, ...city.first]);
    // If this fails, so does the city, and that is where it is dealt with.
    city.code().catch(() => undefined);

    const load = async () => {
      const [{ CityStage }] = await Promise.all([
        import("./cities/cityStage"),
        wait(CARD_ARRIVES),
      ]);
      const card = findCard();
      if (isGone || !card) return;
      stage = new CityStage(city, canvas, card);
      stage.onNightReady = () => isNightReady.set(true);
      stage.onDayComplete = () => isDayComplete.set(true);
      stage.onFireworksEnd = () => isCelebrating.set(false);
      await stage.load((amount) => progress.set(amount));
      if (isGone) return;
      phase.set("ready");
      if (isWanted.peek()) return open();
      if (isShortOfData()) return;
      await wait(REST_FOLLOWS);
      stage?.refine();
    };
    load().catch((error: unknown) => {
      if (isGone) return;
      // It stays a postcard, which is a fine thing to be.
      console.warn("The city did not load", error);
      phase.set("failed");
      onLeave();
    });

    const handleResize = () => stage?.resize();
    window.addEventListener("resize", handleResize);
    return () => {
      isGone = true;
      callOff();
      window.removeEventListener("resize", handleResize);
      stage?.dispose();
      stage = null;
    };
  });

  return {
    phase,
    progress,
    isWaiting,
    isBusy,
    isNight,
    isLighting,
    isDayComplete,
    isNightWaiting,
    areFireworksReady,
    isCelebrating,
    canvasRef,
    enter,
    leave: onLeave,
    prepareNight,
    toggleNight,
    toggleFireworks,
  };
}

export type CityTrip = ReturnType<typeof useCityTrip>;
