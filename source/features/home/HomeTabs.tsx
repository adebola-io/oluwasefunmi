import { Cell, For, type SourceCell } from "retend";
import type { HomeTab, TabId } from "./data";
import { HOME_TABS } from "./data";
import { TabIcon } from "./TabIcon";
import classes from "./HomePage.module.css";

interface TabButtonProps {
  tab: HomeTab;
  activeTab: SourceCell<TabId>;
}

interface HomeTabsProps {
  activeTab: SourceCell<TabId>;
}

function TabButton(props: TabButtonProps) {
  const { tab, activeTab } = props;
  const isCurrent = Cell.derived(() => activeTab.get() === tab.id);
  const isSelected = Cell.derived(() =>
    activeTab.get() === tab.id ? "true" : "false"
  );
  const handleSelect = () => activeTab.set(tab.id);

  return (
    <button
      type="button"
      id={`home-tab-${tab.id}`}
      role="tab"
      aria-selected={isSelected}
      aria-controls={`home-tabpanel-${tab.id}`}
      class={[classes.tab, { [classes.tabCurrent]: isCurrent }]}
      onClick={handleSelect}
    >
      <TabIcon id={tab.id} />
      {tab.label}
    </button>
  );
}

export function HomeTabs(props: HomeTabsProps) {
  const { activeTab } = props;
  const tabButtons = For(HOME_TABS, (tab) => (
    <TabButton tab={tab} activeTab={activeTab} />
  ));

  return (
    <nav class={classes.tabRow} aria-label="Home sections" role="tablist">
      {tabButtons}
    </nav>
  );
}
