import { Cell } from "retend";
import type { Postcard as PostcardType } from "../data/postcards";
import classes from "./Postcard.module.css";
import type { JSX } from "retend/jsx-runtime";

interface Transform {
  tx: number;
  ty: number;
  rotate: number;
}

interface PostcardProps extends PostcardType {
  index?: Cell<number>;
  initialTransform?: Transform;
  height: string;
  selected?: Cell<PostcardType | null>;
  onSelect?: (item: PostcardType) => void;
}

export function Postcard(props: PostcardProps) {
  const { initialTransform, height, index, selected, onSelect, ...postcard } =
    props;

  const isSelected = Cell.derived(() => {
    return selected?.get()?.name === postcard.name;
  });

  // Motion lives in Postcard.module.css (.postcard / [data-selected]); only the
  // per-postcard resting position and rotation are set here.
  const style = Cell.derived((): JSX.StyleValue => {
    return {
      "--height": height,
      "--index": index?.get() ?? 0,
      "--tx": `${initialTransform?.tx ?? 0}px`,
      "--ty": `${initialTransform?.ty ?? 0}px`,
      "--rotate": `${initialTransform?.rotate ?? 0}deg`,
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
