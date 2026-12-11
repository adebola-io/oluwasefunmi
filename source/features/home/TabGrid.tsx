import { For } from "retend";
import { Link } from "retend/router";
import { HomeCard } from "./HomeCard";
import type { HomeTab } from "./data";
import classes from "./HomePage.module.css";

interface TabGridProps {
  tab: HomeTab;
}

interface ViewAllCardProps {
  href: string;
  label: string;
}

function ViewAllCard(props: ViewAllCardProps) {
  const { href, label } = props;

  return (
    <Link class={classes.tile} href={href} aria-label={label} title={label}>
      <span
        class={[
          classes.shot,
          classes.shotCentered,
          classes.viewAll,
          classes.viewAllRow,
        ]}
      >
        View all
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
          style="display:block"
        >
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
    </Link>
  );
}

export function TabGrid(props: TabGridProps) {
  const { tab } = props;
  const isList = tab.layout === "list";

  return (
    <ul class={[classes.grid, { [classes.gridList]: isList }]}>
      {For(tab.cards, (card) => (
        <li>
          <HomeCard card={card} />
        </li>
      ))}
      <li>
        <ViewAllCard href={tab.viewAllHref} label={tab.viewAllLabel} />
      </li>
    </ul>
  );
}
