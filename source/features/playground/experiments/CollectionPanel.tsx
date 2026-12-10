import { Cell, For, If } from "retend";
import { useRouteQuery, useRouter } from "retend/router";
import { paintings } from "@/features/playground/data/paintings";
import { InteractionPanel } from "@/features/playground/components/InteractionPanel/InteractionPanel";
import { PaintingTitleAndArtist } from "@/features/playground/components/PaintingTitleAndArtist";
import { CollectionHint } from "./painting-details/CollectionHint";

export const CollectionPanel = () => {
  const router = useRouter();
  const query = useRouteQuery();
  const hasSelectedPainting = query.has("paintingId");
  const isOpen = Cell.source(false);
  // Once the collection has been opened (or a painting picked), the hint has
  // done its job: keep it away for the rest of the visit.
  const hintDismissed = Cell.source(hasSelectedPainting.get());
  const hintWritten = Cell.source(false);
  // Pulse the button once the hint has pointed at it, until it's opened.
  const pulseToggle = Cell.derived(() => {
    return hintWritten.get() && !hintDismissed.get();
  });

  const dismissHint = () => hintDismissed.set(true);
  const handleHintWritten = () => hintWritten.set(true);
  const handleOpenChange = (open: boolean) => isOpen.set(open);

  hasSelectedPainting.listen((value) => {
    queueMicrotask(() => isOpen.set(!value));
    if (value) dismissHint();
  });
  isOpen.listen((open) => {
    if (open) dismissHint();
  });

  return (
    <>
      <CollectionHint dismissed={hintDismissed} onWritten={handleHintWritten} />
      <InteractionPanel
        modeTitle="Collection"
        isOpen={isOpen}
        pulseToggle={pulseToggle}
        onOpenChange={handleOpenChange}
      >
        <div class="flex flex-col min-h-0">
          <div class="overflow-y-auto pr-2 flex-1 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.1)_transparent]">
            {For(paintings, (painting) => (
              <button
                type="button"
                class="w-full text-left min-h-[6ch] relative cursor-pointer"
                onClick={() =>
                  router.navigate(
                    `/playground/painting-wheel?paintingId=${painting.id}`
                  )
                }
              >
                {If(hasSelectedPainting, {
                  false: () => (
                    <PaintingTitleAndArtist
                      id={`painting-title-${painting.id}`}
                      painting={painting}
                    />
                  ),
                })}
              </button>
            ))}
          </div>
        </div>
      </InteractionPanel>
    </>
  );
};
