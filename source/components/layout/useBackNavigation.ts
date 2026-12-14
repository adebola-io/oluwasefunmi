import { Cell, useScopeContext } from "retend";
import { useRouter } from "retend/router";
import { describePath, RouteHistoryScope } from "@/shared/utils/routeHistory";

/**
 * "Back" for a page: the page the visitor actually came from when there is
 * one (so its tab and scroll come back with it), otherwise `fallback`.
 */
export function useBackNavigation(fallback = "/") {
  const router = useRouter();
  const { previous } = useScopeContext(RouteHistoryScope);
  const href = Cell.derived(() => previous.get() ?? fallback);
  const label = Cell.derived(() => describePath(href.get()));

  const goBack = () => {
    if (previous.get()) return router.back();
    return router.navigate(fallback);
  };

  const handleClick = (event: MouseEvent) => {
    // Let modified clicks open the link in a new tab as usual.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) {
      return;
    }
    event.preventDefault();
    void goBack();
  };

  return { href, label, goBack, handleClick };
}
