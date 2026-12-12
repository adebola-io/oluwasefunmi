import { Cell, onConnected } from "retend";
import type { LoopImage } from "./data";
import { RevealImage } from "./RevealImage";
import classes from "./HomePage.module.css";

interface CardLoopProps {
  image: LoopImage;
}

/**
 * A short looping recording of an experiment, in three layers so the card
 * is never empty: a gradient of the first frame (in the page's HTML, so it
 * paints at once), then the first frame itself condensing in once it loads,
 * then the video fading in over it once it is really playing. The video is
 * only fetched when the card nears the window (a hidden tab fetches
 * nothing) and pauses while off screen. With less motion asked for, the
 * first frame is where it stops.
 */
export function CardLoop(props: CardLoopProps) {
  const { image } = props;
  const videoRef = Cell.source<HTMLVideoElement | null>(null);
  const playing = Cell.source(false);

  onConnected(videoRef, (video) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    video.muted = true;
    video.playsInline = true;
    let attached = false;

    // Shown only once a frame is actually on screen, so it never covers the
    // poster with a blank or half-loaded picture.
    const handlePlaying = () => {
      if ("requestVideoFrameCallback" in video) {
        video.requestVideoFrameCallback(() => playing.set(true));
      } else {
        playing.set(true);
      }
    };
    video.addEventListener("playing", handlePlaying, { once: true });

    // Safari can refuse to start video on its own (Low Power Mode, or
    // autoplay turned off for the site); the first frame stays up, and
    // the loop starts on the first click, tap or key press.
    let visible = false;
    const retry = () => {
      if (visible) void video.play().catch(() => undefined);
    };
    const start = () => {
      void video.play().catch(() => {
        window.addEventListener("pointerdown", retry, { once: true });
        window.addEventListener("keydown", retry, { once: true });
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        if (visible && !attached) {
          video.src = image.src;
          attached = true;
        }
        if (visible) start();
        else video.pause();
      },
      { rootMargin: "200px 0px" }
    );
    observer.observe(video);
    return () => {
      observer.disconnect();
      video.removeEventListener("playing", handlePlaying);
      window.removeEventListener("pointerdown", retry);
      window.removeEventListener("keydown", retry);
      video.pause();
    };
  });

  return (
    <span
      class={classes.loop}
      style={{ "background-image": image.placeholder }}
      aria-hidden="true"
    >
      <RevealImage src={image.poster} alt="" class={classes.loopLayer} />
      <video
        ref={videoRef}
        class={[
          classes.loopLayer,
          classes.loopVideo,
          { [classes.loopVideoPlaying]: playing },
        ]}
        loop
        muted
        preload="none"
      />
    </span>
  );
}
