import { Cell, onConnected } from "retend";
import classes from "./HomePage.module.css";

declare global {
  /** Filled by the inline script in index.html, before hydration. */
  var __revealed: Set<string> | undefined;
}

// Pictures already revealed this visit appear at once when their card is
// drawn again (another tab, back from an experiment).
const revealed = new Set<string>();

const wasRevealed = (src: string) =>
  revealed.has(src) || Boolean(globalThis.__revealed?.has(src));

interface RevealImageProps {
  src: string;
  alt: string;
  class?: string;
}

/**
 * A card picture that condenses in once it has loaded, as the Squire site's
 * backdrops do: it settles from slightly enlarged and transparent to its
 * place. It is decoded first, so the frame it reveals is already sharp.
 * Before hydration, a small script in index.html does the same for any
 * picture marked data-reveal, so a slow connection does not hold pictures
 * back until the app's JavaScript arrives; this picks up from there.
 */
export function RevealImage(props: RevealImageProps) {
  const { src, alt, class: className } = props;
  const ready = Cell.source(wasRevealed(src));
  const imageRef = Cell.source<HTMLImageElement | null>(null);

  const reveal = (image: HTMLImageElement) => {
    if (ready.get()) return;
    if (image.dataset.ready === "true") {
      revealed.add(src);
      ready.set(true);
      return;
    }
    void image
      .decode()
      .catch(() => undefined)
      .then(() => {
        // Two frames: the hidden state is painted before the reveal starts,
        // cached loads included.
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (!image.isConnected) return;
            revealed.add(src);
            ready.set(true);
          });
        });
      });
  };

  const handleLoad = (event: Event) => {
    const image = event.currentTarget;
    if (image instanceof HTMLImageElement) reveal(image);
  };

  onConnected(imageRef, (image) => {
    if (image.complete && image.naturalWidth > 0) reveal(image);
  });

  return (
    <img
      ref={imageRef}
      src={src}
      alt={alt}
      loading="lazy"
      data-reveal=""
      data-ready={ready}
      class={[classes.reveal, className]}
      onLoad={handleLoad}
    />
  );
}
