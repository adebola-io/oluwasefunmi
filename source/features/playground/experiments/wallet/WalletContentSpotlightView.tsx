import { For, If, SourceCell } from "retend";
import { JSX } from "retend/jsx-runtime";
import { Teleport } from "retend-web";
import { WalletItem, WalletItemType } from "./WalletItem";
import classes from "./WalletContentSpotlightView.module.css";

interface WalletContentSpotlightViewProps {
  item: SourceCell<WalletItemType | null>;
  children?: JSX.Children;
}

export function WalletContentSpotlightView(
  props: WalletContentSpotlightViewProps
) {
  const { item } = props;
  const handleClick = () => {
    item.set(null);
  };

  // The Teleport must stay mounted for as long as the showcase is, with only
  // its contents toggling. If the Teleport itself were conditional, its
  // container would be removed from the DOM before the unique WalletItem
  // measured itself on close, and the card would fly back into its pocket
  // from a 0x0 rect at the top-left instead of from the spotlight.
  return (
    <Teleport to="body">
      {If(item, () => (
        <div class={classes.overlay} onClick--self={handleClick}>
          <div data-wallet-spotlight class={classes.spotlight}>
            <div class={classes.itemContainer}>
              {If(item, (i) => (
                <WalletItem id={i} item={i} selectedWalletItem={item} />
              ))}
            </div>
            <div class={classes.hoverTarget}>
              {For(Array(16).fill(0), () => (
                <div class={classes.hoverBox}></div>
              ))}
            </div>
          </div>
        </div>
      ))}
    </Teleport>
  );
}
