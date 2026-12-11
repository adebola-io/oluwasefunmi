import type { TabId } from "./data";
import { HOME_TABS } from "./data";

const TAB_PARAM = "tab";

export function isTabId(value: string | null): value is TabId {
  if (!value) {
    return false;
  }
  return HOME_TABS.some((tab) => tab.id === value);
}

/** The tab named in the address bar, if it is one we know. */
export function readTabFromUrl(): TabId | null {
  const params = new URLSearchParams(window.location.search);
  const value = params.get(TAB_PARAM);
  return isTabId(value) ? value : null;
}

/* Writes the open tab to the address bar so a refresh or a shared link
   lands on the same panel. History is replaced rather than pushed: a tab
   is a view of one page, not a new step to come back to. */
export function writeTabToUrl(tab: TabId) {
  const url = new URL(window.location.href);
  if (tab === HOME_TABS[0].id) {
    url.searchParams.delete(TAB_PARAM);
  } else {
    url.searchParams.set(TAB_PARAM, tab);
  }
  window.history.replaceState(null, "", url);
}
