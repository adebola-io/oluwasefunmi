import { For } from "retend";
import type { JSX } from "retend/jsx-runtime";
import { HomeCard } from "./HomeCard";
import type { HomeCard as HomeCardData, TabLayout } from "./data";
import classes from "./HomePage.module.css";

interface TabGridProps {
  cards: JSX.ValueOrCell<HomeCardData[]>;
  layout: TabLayout;
  /** Extra items after the cards: loading placeholders, a retry row. */
  children?: JSX.Template;
}

export function TabGrid(props: TabGridProps) {
  const { cards, layout, children } = props;

  return (
    <ul class={[classes.grid, { [classes.gridList]: layout === "list" }]}>
      {For(cards, (card) => (
        <li class={classes.gridItem}>
          <HomeCard card={card} />
        </li>
      ))}
      {children}
    </ul>
  );
}
