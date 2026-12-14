import type { RouteComponent } from "retend/router";
import { useBackNavigation } from "@/components/layout/useBackNavigation";
import { PlaygroundLayout } from "@/features/playground/components/PlaygroundLayout";
import { SITE_URL } from "@/shared/constants";
import classes from "./MusicPlayer.module.css";
import {
  AlbumBasket,
  type AlbumBasketProps,
} from "./music-details/AlbumBasket";
import {
  AlbumSelectionContext,
  AlbumSelectionScope,
} from "./music-details/AlbumSelectionScope";
import { SIZING_CLASSES } from "./music-details/albumGrid";
import { Cell, For } from "retend";
import type { Album } from "../data/music-project";
import { albumGroups } from "./music-details/albumGroups";
import { ClientOnly } from "retend-server";

const MusicPlayer: RouteComponent = () => {
  const leave = useBackNavigation("/");
  const selected = Cell.source<AlbumBasketProps | null>(null);
  const selectedAlbum = Cell.source<Album | null>(null);
  const back = Cell.source<(() => void | Promise<void>) | null>(null);
  const value: AlbumSelectionContext = {
    collection: selected,
    album: selectedAlbum,
    back,
  };
  const backLabel = Cell.derived(() =>
    selectedAlbum.get()
      ? "back to albums"
      : selected.get()
        ? "back to collections"
        : leave.label.get()
  );
  const handleBack = () => {
    const backAction = back.get();
    if (selectedAlbum.get()) selectedAlbum.set(null);
    else if (backAction) void backAction();
    else void leave.goBack();
  };

  return (
    <ClientOnly>
      <div class={[classes.app, SIZING_CLASSES]}>
        <PlaygroundLayout
          title="Vinyl Player"
          backLabel={backLabel}
          onBack={handleBack}
        >
          <div class="h-screen w-full max-w-340 px-4 md:px-10 grid place-items-center m-auto">
            <AlbumSelectionScope.Provider value={value}>
              <div class="size-full animate-fade-in grid grid-cols-2 place-items-center pt-16 md:pt-50 lg:grid-cols-3 xl:grid-cols-4">
                {For(albumGroups, (group) => (
                  <AlbumBasket {...group} />
                ))}
              </div>
            </AlbumSelectionScope.Provider>
          </div>
        </PlaygroundLayout>
      </div>
    </ClientOnly>
  );
};

MusicPlayer.metadata = () => ({
  title: "Vinyl Player | Playground",
  description:
    "A tactile vinyl player with animated record artwork and smooth playback.",
  ogTitle: "Vinyl Player | Playground",
  ogDescription:
    "A tactile vinyl player with animated record artwork and smooth playback.",
  ogImage: `${SITE_URL}/og/vinyl-player.png`,
  twitterTitle: "Vinyl Player | Playground",
  twitterDescription:
    "A tactile vinyl player with animated record artwork and smooth playback.",
  twitterImage: `${SITE_URL}/og/vinyl-player.png`,
  viewport: "width=device-width, initial-scale=1.0",
});

export default MusicPlayer;
