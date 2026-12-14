import { preloadImages } from "@/shared/utils/imagePreloader";
import { For, onSetup } from "retend";
import type { JSX } from "retend/jsx-runtime";
import type { Album } from "../../data/music-project";
import { AlbumCover } from "./AlbumCover";
import { Basket } from "./Basket";
import { BasketItem } from "./BasketItem";

interface AlbumBasketPreviewProps {
  albums: Album[];
  color: string;
  selected: JSX.ValueOrCell<boolean>;
  text: string;
  title: string;
}

export function AlbumBasketPreview(props: AlbumBasketPreviewProps) {
  const { albums, color, selected, text, title } = props;

  onSetup(() => {
    preloadImages(albums.map((album) => album.imageUrl));
  });

  return (
    <>
      <div
        class={[
          "transform-3d transition-transform duration-500 ease-(--ease-spring)",
          "transform-[rotateX(-20.1357deg)_rotateY(36.994deg)] translate-[0_35%]",
          { "transform-[rotateX(0deg)_rotateY(0deg)]!": selected },
        ]}
      >
        <Basket color={color} selected={selected}>
          {For(albums, (album, index) => (
            <BasketItem index={index} depth="min(5px,1dvw)">
              <AlbumCover
                index={index}
                id={album.imageId}
                album={album}
                interactive={false}
              />
            </BasketItem>
          ))}
        </Basket>
      </div>
      <h2 class="mt-[25%]! text-lg leading-tight md:text-3xl">{title}</h2>
      <h3
        class="text-sm"
        style={{ color: "color-mix(in srgb, var(--color), white)" }}
      >
        {text}
      </h3>
    </>
  );
}
