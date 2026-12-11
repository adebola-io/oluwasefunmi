import { Cell, For, type SourceCell } from "retend";
import type { HomeTab, TabId } from "./data";
import { HOME_TABS } from "./data";
import { TabGrid } from "./TabGrid";
import classes from "./HomePage.module.css";

interface TabPanelProps {
  tab: HomeTab;
  activeTab: SourceCell<TabId>;
}

interface TabPanelsProps {
  activeTab: SourceCell<TabId>;
}

function TabPanel(props: TabPanelProps) {
  const { tab, activeTab } = props;
  const isActive = Cell.derived(() => activeTab.get() === tab.id);
  const isHidden = Cell.derived(() => activeTab.get() !== tab.id);

  return (
    <div
      id={`home-tabpanel-${tab.id}`}
      role="tabpanel"
      aria-labelledby={`home-tab-${tab.id}`}
      class={[
        classes.panel,
        { [classes.panelActive]: isActive, [classes.panelHidden]: isHidden },
      ]}
    >
      <TabGrid tab={tab} />
    </div>
  );
}

export function TabPanels(props: TabPanelsProps) {
  const { activeTab } = props;
  const panels = For(HOME_TABS, (tab) => (
    <TabPanel tab={tab} activeTab={activeTab} />
  ));

  return <div class={classes.panels}>{panels}</div>;
}
