import { Cell, For, type SourceCell } from "retend";
import type { JSX } from "retend/jsx-runtime";
import { BookmarksGrid } from "./BookmarksGrid";
import type { HomeCard, HomeTab, TabId } from "./data";
import { HOME_TABS, PLAYGROUND_CARDS, WORK_CARDS } from "./data";
import { TabGrid } from "./TabGrid";
import classes from "./HomePage.module.css";

interface TabPanelProps {
  tab: HomeTab;
  activeTab: Cell<TabId>;
  notes: Cell<HomeCard[]>;
}

interface TabPanelsProps {
  activeTab: Cell<TabId>;
  notes: Cell<HomeCard[]>;
  ref?: SourceCell<HTMLElement | null>;
}

function TabPanel(props: TabPanelProps) {
  const { tab, activeTab, notes } = props;
  const isActive = Cell.derived(() => activeTab.get() === tab.id);

  let content: JSX.Template;
  if (tab.id === "bookmarks") content = <BookmarksGrid />;
  else if (tab.id === "notes") {
    content = <TabGrid cards={notes} layout={tab.layout} />;
  } else {
    const cards = tab.id === "works" ? WORK_CARDS : PLAYGROUND_CARDS;
    content = <TabGrid cards={cards} layout={tab.layout} />;
  }

  return (
    <div
      id={`home-tabpanel-${tab.id}`}
      role="tabpanel"
      aria-labelledby={`home-tab-${tab.id}`}
      class={[classes.panel, { [classes.panelActive]: isActive }]}
    >
      {content}
    </div>
  );
}

export function TabPanels(props: TabPanelsProps) {
  const { activeTab, notes, ref } = props;
  const panels = For(HOME_TABS, (tab) => (
    <TabPanel tab={tab} activeTab={activeTab} notes={notes} />
  ));

  return (
    <div ref={ref} class={classes.panels}>
      {panels}
    </div>
  );
}
