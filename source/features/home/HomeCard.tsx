import { Link } from "retend/router";
import { CardImage, CardLabel } from "./CardImage";
import type { HomeCard as HomeCardData } from "./data";
import classes from "./HomePage.module.css";

interface CardShotProps {
  card: HomeCardData;
}

interface HomeCardProps {
  card: HomeCardData;
}

const CENTERED_KINDS = new Set(["logo", "mask", "wordmark"]);

function CardShot(props: CardShotProps) {
  const { card } = props;
  const centered = CENTERED_KINDS.has(card.image.kind);
  const dashed = card.image.kind === "none";

  return (
    <span
      class={[
        classes.shot,
        {
          [classes.shotCentered]: centered,
          [classes.shotDashed]: dashed,
        },
      ]}
    >
      <CardImage card={card} />
      <CardLabel card={card} />
    </span>
  );
}

export function HomeCard(props: HomeCardProps) {
  const { card } = props;

  if (card.external) {
    return (
      <a
        class={classes.tile}
        href={card.href}
        target="_blank"
        rel="noopener noreferrer"
        title={card.title}
      >
        <CardShot card={card} />
      </a>
    );
  }

  return (
    <Link class={classes.tile} href={card.href} title={card.title}>
      <CardShot card={card} />
    </Link>
  );
}
