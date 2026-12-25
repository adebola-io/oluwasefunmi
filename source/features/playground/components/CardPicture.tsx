import { Cell, If, onConnected } from "retend";
import classes from "./Postcard.module.css";

// Milliseconds between one picture starting to appear and the next.
const TURN = 70;
let lastTurn: Promise<unknown> = Promise.resolve();

/**
 * Ten pictures appearing in one frame would make that frame late, so they come
 * in one after another.
 */
function takeTurn() {
  lastTurn = lastTurn.then(
    () => new Promise((resolve) => setTimeout(resolve, TURN))
  );
  return lastTurn;
}

interface CardPictureProps {
  src: string;
  /** The same picture as WebP, for browsers that cannot read AVIF. */
  fallback: string;
  /** The picture's colours as a CSS gradient, there from the first paint. */
  placeholder: string;
  /** Until this is true only the colours are there, and nothing is fetched. */
  mayLoad: Cell<boolean>;
}

/**
 * The picture printed on a card. Its colours are there at once, and the picture
 * settles in over them once it has arrived whole, never line by line.
 */
export function CardPicture(props: CardPictureProps) {
  const { src, fallback, placeholder, mayLoad } = props;
  const imageRef = Cell.source<HTMLImageElement | null>(null);
  const isReady = Cell.source(false);

  const reveal = async (image: HTMLImageElement) => {
    if (isReady.peek()) return;
    await image.decode().catch(() => undefined);
    await takeTurn();
    if (!image.isConnected) return;
    isReady.set(true);
  };

  const handleLoad = (event: Event) => {
    if (event.currentTarget instanceof HTMLImageElement) {
      void reveal(event.currentTarget);
    }
  };

  onConnected(imageRef, (image) => {
    // Or the browser may fade in an empty space, and drop the picture in later.
    image.decoding = "sync";
    if (image.complete && image.naturalWidth > 0) void reveal(image);
  });

  return (
    <>
      <div class={classes.colours} style={{ backgroundImage: placeholder }} />
      {If(mayLoad, () => (
        <picture>
          <source srcSet={src} type="image/avif" />
          <img
            ref={imageRef}
            src={fallback}
            alt=""
            data-ready={isReady}
            class={classes.image}
            onLoad={handleLoad}
          />
        </picture>
      ))}
    </>
  );
}
