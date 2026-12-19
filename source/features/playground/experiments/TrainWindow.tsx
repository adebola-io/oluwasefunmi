import { Cell, If } from "retend";
import type { RouteComponent } from "retend/router";
import { ClientOnly } from "retend-server";
import { useBackNavigation } from "@/components/layout/useBackNavigation";
import { PlaygroundLayout } from "@/features/playground/components/PlaygroundLayout";
import { SITE_URL } from "@/shared/constants";
import { HoldButton } from "./train/HoldButton";
import { useJourney } from "./train/useJourney";
import { STOPS } from "./train/worlds";
import classes from "./TrainWindow.module.css";

const DESCRIPTION =
  "A toy train you can climb inside, with a different world after every tunnel.";

const TrainWindow: RouteComponent = () => {
  const back = useBackNavigation("/");
  const journey = useJourney();
  const { stage, world, isHeld, pointerActive, isUnsupported } = journey;

  const isToy = Cell.derived(() => stage.get() === "toy");
  const isInside = Cell.derived(() => stage.get() === "inside");
  const backLabel = Cell.derived(() => {
    return stage.get() === "toy" ? back.label.get() : "Step off";
  });
  const stageLabel = Cell.derived(() => {
    if (stage.get() === "toy") return "Get into a carriage";
    const place = STOPS[world.get()].name;
    const action = isHeld.get() ? "set the train off" : "stop the train";
    return `Out of the train window: ${place}. Press Enter to ${action}`;
  });

  const handleBack = () => {
    if (stage.peek() === "toy") return back.goBack();
    journey.stepOff();
  };

  const handleStageKey = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (stage.peek() === "toy") journey.board(0, 1);
    else journey.toggleHold();
  };

  return (
    <div class={classes.app}>
      <PlaygroundLayout
        title="Window Seat"
        backLabel={backLabel}
        onBack={handleBack}
      >
        <ClientOnly>
          <div
            class={[
              classes.frame,
              {
                [classes.isToy]: isToy,
                [classes.isInside]: isInside,
                [classes.clickable]: pointerActive,
              },
            ]}
          >
            <canvas
              ref={journey.canvasRef}
              role="button"
              tabIndex={0}
              aria-label={stageLabel}
              class={classes.stage}
              onPointerDown={journey.handlePointerDown}
              onPointerMove={journey.handlePointerMove}
              onPointerLeave={journey.handlePointerLeave}
              onPointerUp={journey.handlePointerEnd}
              onPointerCancel={journey.handlePointerEnd}
              onClick={journey.handleClick}
              onKeyDown={handleStageKey}
            />

            {If(isUnsupported, () => (
              <p class={classes.notice}>
                This one is drawn with WebGL, which this browser has switched
                off.
              </p>
            ))}

            <HoldButton isHeld={isHeld} onToggle={journey.toggleHold} />
          </div>
        </ClientOnly>
      </PlaygroundLayout>
    </div>
  );
};

TrainWindow.metadata = () => ({
  title: "Window Seat | Playground",
  description: DESCRIPTION,
  ogTitle: "Window Seat | Playground",
  ogDescription: DESCRIPTION,
  ogImage: `${SITE_URL}/og/window-seat.png`,
  twitterTitle: "Window Seat | Playground",
  twitterDescription: DESCRIPTION,
  twitterImage: `${SITE_URL}/og/window-seat.png`,
  viewport: "width=device-width, initial-scale=1.0",
});

export default TrainWindow;
