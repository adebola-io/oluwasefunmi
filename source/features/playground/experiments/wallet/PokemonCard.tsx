import type { ImageModule } from "@/shared/types";
import { preloadImages } from "@/shared/utils/imagePreloader";
import { WalletCard } from "./WalletCard";

const imageModules = import.meta.glob<ImageModule>(
  "/source/features/playground/data/images/wallet-cards/monster-card.webp",
  { eager: true }
);

const cardImage =
  imageModules[
    "/source/features/playground/data/images/wallet-cards/monster-card.webp"
  ].default;

if (typeof window !== "undefined") {
  preloadImages([cardImage]);
}

export function PokemonCard() {
  return (
    <WalletCard class="aspect-[1.75] w-full h-auto">
      <img
        src={cardImage}
        alt="Mossbyte collector card"
        draggable={false}
        class="size-full"
      />
    </WalletCard>
  );
}
