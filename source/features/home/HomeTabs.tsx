import { Cell, For } from "retend";
import type { HomeTab, TabId } from "./data";
import { HOME_TABS } from "./data";
import { TabIcon } from "./TabIcon";
import classes from "./HomePage.module.css";

interface TabButtonProps {
  tab: HomeTab;
  activeTab: Cell<TabId>;
  onSelect: (tab: TabId) => void;
}

interface HomeTabsProps {
  activeTab: Cell<TabId>;
  onSelect: (tab: TabId) => void;
}

function TabButton(props: TabButtonProps) {
  const { tab, activeTab, onSelect } = props;
  const isCurrent = Cell.derived(() => activeTab.get() === tab.id);
  const isSelected = Cell.derived(() => String(isCurrent.get()));
  // One stop in the tab order: the selected tab. Arrow keys move between
  // them, as the tab pattern expects.
  const tabIndex = Cell.derived(() => (isCurrent.get() ? 0 : -1));
  const handleSelect = () => onSelect(tab.id);

  return (
    <button
      type="button"
      id={`home-tab-${tab.id}`}
      role="tab"
      aria-selected={isSelected}
      aria-controls={`home-tabpanel-${tab.id}`}
      tabIndex={tabIndex}
      class={[classes.tab, { [classes.tabCurrent]: isCurrent }]}
      onClick={handleSelect}
    >
      <TabIcon id={tab.id} />
      {tab.label}
    </button>
  );
}

export function HomeTabs(props: HomeTabsProps) {
  const { activeTab, onSelect } = props;

  const handleKeyDown = (event: KeyboardEvent) => {
    const index = HOME_TABS.findIndex((tab) => tab.id === activeTab.get());
    const lastIndex = HOME_TABS.length - 1;
    let nextIndex = index;

    if (event.key === "ArrowRight") {
      nextIndex = index === lastIndex ? 0 : index + 1;
    } else if (event.key === "ArrowLeft") {
      nextIndex = index === 0 ? lastIndex : index - 1;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = lastIndex;
    } else {
      return;
    }

    // The arrow keys would otherwise scroll the page.
    event.preventDefault();
    const next = HOME_TABS[nextIndex];
    onSelect(next.id);
    document.getElementById(`home-tab-${next.id}`)?.focus();
  };

  return (
    <div class={classes.tabBar}>
      <div
        class={classes.tabRow}
        role="tablist"
        aria-label="Home sections"
        onKeyDown={handleKeyDown}
      >
        {For(HOME_TABS, (tab) => (
          <TabButton tab={tab} activeTab={activeTab} onSelect={onSelect} />
        ))}
      </div>
    </div>
  );
}
