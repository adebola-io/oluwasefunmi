import { preloadImages } from "@/shared/utils/imagePreloader";
import { For, If, onSetup, useScopeContext } from "retend";
import { Teleport } from "retend-web";
import type { Album } from "../../data/music-project";
import { AlbumCover } from "./AlbumCover";
import classes from "./AlbumCover.module.css";
import pageClasses from "../MusicPlayer.module.css";
import { SIZING_CLASSES } from "./albumGrid";
import { AlbumPlayerView } from "./AlbumPlayerView";
import { AlbumSelectionScope } from "./AlbumSelectionScope";

interface AlbumGridOverlayProps {
  albums: Album[];
}

export function AlbumGridOverlay(props: AlbumGridOverlayProps) {
  const { albums } = props;
  const { album: selectedAlbum } = useScopeContext(AlbumSelectionScope);

  onSetup(() => {
    preloadImages(albums.map((album) => album.imageUrl));
  });

  return (
    <Teleport to="body" class={SIZING_CLASSES}>
      <div
        class={[
          pageClasses.scrollArea,
          "fixed inset-0 flex gap-5 pt-24 px-5 md:pt-40 md:px-10 justify-center",
        ]}
      >
        <div
          class={[
            classes.coverGrid,
            // Phones get three covers across the screen rather than two
            // small ones in the middle.
            "max-w-300 gap-3 md:gap-5 flex flex-row-reverse flex-wrap justify-center [--album-cover-size:calc(var(--size)*2)] max-md:[--album-cover-size:calc((100vw-64px)/3)]",
          ]}
        >
          {For(albums, (album, index) => (
            // Each cover sits in a fixed-size slot so the grid doesn't reflow
            // as covers leave one by one on the way back to the crate.
            // Without it, the remaining covers shift into vacated slots
            // before UniqueTransition measures them, and fly from the
            // wrong place.
            <div class={classes.coverSlot}>
              <AlbumCover
                index={index}
                id={album.imageId}
                album={album}
                interactive={true}
              />
            </div>
          ))}
          {/*
            The Teleport stays mounted while the grid is open, and only its
            contents toggle. If the Teleport itself were conditional, its
            container would be removed from the DOM before the unique
            AlbumRecord measured itself on close, and the record would fly
            back to its cover from a 0x0 rect instead of from the player.
          */}
          <Teleport to="body">
            {If(selectedAlbum, () => (
              <div
                class={[
                  pageClasses.scrollArea,
                  "fixed inset-0 flex items-center justify-center",
                ]}
              >
                <AlbumPlayerView />
              </div>
            ))}
          </Teleport>
        </div>
      </div>
    </Teleport>
  );
}
