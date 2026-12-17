import { Cell } from "retend";
import { BirthdayNote } from "./BirthdayNote";
import { ExpressiveSwitch } from "./ExpressiveSwitch";
import { HeroName, type NameState } from "./HeroName";
import classes from "./HomePage.module.css";

interface HomeHeroProps {
  expressive: Cell<boolean>;
  onToggleExpressive: () => void;
}

export function HomeHero(props: HomeHeroProps) {
  const { expressive, onToggleExpressive } = props;
  const nameState = Cell.source<NameState>("waiting");
  const handleNameState = (next: NameState) => nameState.set(next);

  return (
    <header class={classes.hero}>
      <div class={classes.nameBlock}>
        <BirthdayNote nameState={nameState} />
        <HeroName state={nameState} onNameState={handleNameState} />
      </div>

      <div class={classes.intro}>
        <p>
          I am Sefunmi{" "}
          <span aria-hidden="true" class={classes.chipPhoto}>
            <img src="/images/home/portrait.jpg" alt="" />
          </span>
          . I work on{" "}
          <ExpressiveSwitch
            expressive={expressive}
            onToggle={onToggleExpressive}
          />{" "}
          expressive interfaces and useful web products.
        </p>
        <p>
          I am focused mostly on{" "}
          <span aria-hidden="true" class={classes.chipKeys}>
            <svg
              width="26"
              height="11"
              viewBox="0 0 32 14"
              fill="none"
              stroke-width="1.4"
              stroke-linecap="round"
              stroke-linejoin="round"
              style={{ stroke: "var(--text-secondary)" }}
            >
              <rect x="1" y="4.5" width="8" height="5" rx="1.5" />
              <path d="M9 7h6M15 3v8M15 3h6M15 11h6" />
              <rect x="21" y="0.8" width="10" height="4.4" rx="1.5" />
              <rect
                x="21"
                y="8.8"
                width="10"
                height="4.4"
                rx="1.5"
                style={{ fill: "var(--text-secondary)" }}
              />
            </svg>
          </span>{" "}
          frontend systems, motion, devtools and interaction-heavy experiments.
        </p>
      </div>

      <div class={classes.contactWrap}>
        <a href="mailto:adebolaakomolafe@gmail.com" class={classes.contact}>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m22 7l-8.991 5.727a2 2 0 0 1-2.009 0L2 7" />
            <rect width="20" height="16" x="2" y="4" rx="2" />
          </svg>
          <span>Contact me</span>
        </a>
      </div>
    </header>
  );
}
