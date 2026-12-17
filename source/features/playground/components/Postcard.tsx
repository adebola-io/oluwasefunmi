import { Cell } from "retend";
import type { Postcard as PostcardType } from "../data/postcards";
import classes from "./Postcard.module.css";
import type { JSX } from "retend/jsx-runtime";

export interface Transform {
  tx: number;
  ty: number;
  rotate: number;
}

/** Where the cards sit on the page, and how big they are. */
export interface Placement {
  width: number;
  height: number;
  transforms: Transform[];
}

interface PostcardProps extends PostcardType {
  index: Cell<number>;
  placement: Cell<Placement>;
  selected?: Cell<PostcardType | null>;
  onSelect?: (item: PostcardType) => void;
}

export function Postcard(props: PostcardProps) {
  const { placement, index, selected, onSelect, ...postcard } = props;

  const isSelected = Cell.derived(() => {
    return selected?.get()?.name === postcard.name;
  });

  // Only the resting position, rotation and size are set here; the motion lives
  // in Postcard.module.css.
  const style = Cell.derived((): JSX.StyleValue => {
    const layout = placement.get();
    const resting = layout.transforms[index.get()];

    return {
      "--width": `${layout.width}px`,
      "--height": `${layout.height}px`,
      "--index": index.get(),
      "--tx": `${resting?.tx ?? 0}px`,
      "--ty": `${resting?.ty ?? 0}px`,
      "--rotate": `${resting?.rotate ?? 0}deg`,
    };
  });

  const handleClick = () => {
    onSelect?.(postcard);
  };

  return (
    <button
      type="button"
      data-selected={isSelected}
      class={classes.postcard}
      onClick={handleClick}
      style={style}
    >
      <div class={classes.clip}>
        <div
          class={classes.content}
          style={{ backgroundImage: postcard.placeholderGradient }}
        >
          <img
            src={postcard.imageUrl}
            alt={postcard.name}
            class={classes.image}
          />
        </div>
      </div>
    </button>
  );
}
