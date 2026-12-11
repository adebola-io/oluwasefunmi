import type { HomeCard, LogoSize } from "./data";
import classes from "./HomePage.module.css";

interface CardImageProps {
  card: HomeCard;
}

interface CardLabelProps {
  card: HomeCard;
}

const LOGO_CLASSES: Record<LogoSize, string> = {
  indigo: classes.logoIndigo,
  quizwiz: classes.logoQuizwiz,
  retend: classes.logoRetend,
  enjoy: classes.logoEnjoy,
  whirlwind: classes.logoWhirlwind,
};

export function CardImage(props: CardImageProps) {
  const { card } = props;
  const image = card.image;

  if (image.kind === "photo" && image.fit === "contain") {
    return (
      <img
        src={image.src}
        alt={image.alt}
        loading="lazy"
        class={classes.shotImgContain}
      />
    );
  }

  if (image.kind === "photo") {
    return (
      <img
        src={image.src}
        alt={image.alt}
        loading="lazy"
        class={classes.shotImgCover}
      />
    );
  }

  if (image.kind === "mask") {
    const maskClass = LOGO_CLASSES[image.size];
    return (
      <span
        role="img"
        aria-label={image.alt}
        class={[classes.workLogo, maskClass]}
      />
    );
  }

  if (image.kind === "logo") {
    const logoClass = LOGO_CLASSES[image.size];
    return (
      <img
        src={image.src}
        alt={image.alt}
        loading="lazy"
        class={[classes.workLogo, logoClass]}
      />
    );
  }

  // No picture for this post yet: the design's dashed frame with a
  // picture icon.
  return (
    <span class={classes.noteEmpty} aria-hidden="true">
      <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
        <circle cx="9" cy="9" r="2" />
        <path d="m21 15l-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
      </svg>
    </span>
  );
}

export function CardLabel(props: CardLabelProps) {
  const { card } = props;

  if (!card.subtitle) {
    return <span class={classes.cardLabel}>{card.title}</span>;
  }

  const subtitle = card.date ? (
    <time class={classes.cardSubtitle} dateTime={card.date}>
      {card.subtitle}
    </time>
  ) : (
    <span class={classes.cardSubtitle}>{card.subtitle}</span>
  );

  return (
    <span class={[classes.cardLabel, classes.cardLabelStacked]}>
      <span class={classes.cardTitleClamped}>{card.title}</span>
      {subtitle}
    </span>
  );
}
