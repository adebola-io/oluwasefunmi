import { useRouteQuery, useRouter } from "retend/router";

const PICKED = "Selected";
const OPEN = "Open";

/**
 * Which card is picked and whether its city is open, kept in the address. Each
 * is a step of its own, so the browser's back button undoes them one at a time:
 * the city closes to its card, then the card goes down.
 */
export function useCardAddress() {
  const router = useRouter();
  const query = useRouteQuery();
  const picked = query.get(PICKED);
  const isOpen = query.has(OPEN);
  // Whether the step before this one is the card. It is not after a reload.
  let isCardBehind = false;

  const pick = (name: string) => query.set(PICKED, name);

  const putDown = () => query.delete(PICKED, OPEN);

  const open = () => {
    if (isOpen.peek()) return;
    isCardBehind = true;
    void query.set(OPEN, "true");
  };

  const close = () => {
    if (!isOpen.peek()) return;
    // The router runs in stack mode: an address it has been at is gone back to.
    if (isCardBehind) return void query.delete(OPEN);
    const { path } = router.getCurrentRoute().peek();
    const rest = new URLSearchParams({ [PICKED]: picked.peek() ?? "" });
    void router.replace(`${path}?${rest}`);
  };

  return { picked, isOpen, pick, putDown, open, close };
}

export type CardAddress = ReturnType<typeof useCardAddress>;
