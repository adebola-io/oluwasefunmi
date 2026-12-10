import { Cell } from "retend";
import { Wallet } from "./Wallet";
import { WalletContentSpotlightView } from "./WalletContentSpotlightView";
import { WalletItem, WalletItemType } from "./WalletItem";
import { WalletContainer } from "./WalletContainer";

export function FirstWalletShowcase() {
  const selectedWalletItem = Cell.source<WalletItemType | null>(null);
  const selectWalletItem = (item: WalletItemType) => {
    selectedWalletItem.set(item);
  };
  const closeSpotlight = () => selectedWalletItem.set(null);

  return (
    <div class="grid place-items-center">
      <div
        class={[
          "[grid-area:1/1]",
          { "opacity-30 duration-200": selectedWalletItem },
        ]}
      >
        <WalletContainer texture="saffiano-leather" color="#5b475a">
          <Wallet.LeftFlap>
            <Wallet.SubPocket index={0}>
              <WalletItem
                id="serene-card"
                item="serene-card"
                selectedWalletItem={selectedWalletItem}
                onSelect={selectWalletItem}
              />
            </Wallet.SubPocket>
            <Wallet.SubPocket index={1}>
              <WalletItem
                id="qr-code-card"
                item="qr-code-card"
                selectedWalletItem={selectedWalletItem}
                onSelect={selectWalletItem}
              />
            </Wallet.SubPocket>
            <Wallet.SubPocket index={2}>
              <WalletItem
                id="credit-card"
                item="credit-card"
                selectedWalletItem={selectedWalletItem}
                onSelect={selectWalletItem}
              />
            </Wallet.SubPocket>
          </Wallet.LeftFlap>
          <Wallet.RightFlap>
            <Wallet.SubPocket index={0}>
              <WalletItem
                id="id-card"
                item="id-card"
                selectedWalletItem={selectedWalletItem}
                onSelect={selectWalletItem}
              />
            </Wallet.SubPocket>
            <Wallet.SubPocket index={1}>
              <WalletItem
                id="rainbow-card"
                item="rainbow-card"
                selectedWalletItem={selectedWalletItem}
                onSelect={selectWalletItem}
              />
            </Wallet.SubPocket>
            <Wallet.SubPocket index={2}>
              <WalletItem
                id="naira-note"
                item="naira-note"
                selectedWalletItem={selectedWalletItem}
                onSelect={selectWalletItem}
              />
            </Wallet.SubPocket>
          </Wallet.RightFlap>
        </WalletContainer>
      </div>

      <WalletContentSpotlightView
        item={selectedWalletItem}
        onSelect={selectWalletItem}
        onClose={closeSpotlight}
      />
    </div>
  );
}
