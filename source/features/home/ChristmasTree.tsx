import { Cell, For, If, onSetup } from "retend";
import { isChristmasTime } from "./christmas";
import type { NameState } from "./HeroName";
import classes from "./HomePage.module.css";

interface Bauble {
  x: number;
  y: number;
  color: string;
}

// One under each tip of the tree, from the bottom up, as they are hung.
const BAUBLES: Bauble[] = [
  { x: 17, y: 94, color: "var(--color-v3-tree-berry)" },
  { x: 87, y: 86, color: "var(--color-v3-pen)" },
  { x: 26, y: 69, color: "var(--color-v3-pen)" },
  { x: 77, y: 64, color: "var(--color-v3-tree-star)" },
  { x: 66, y: 46, color: "var(--color-v3-tree-berry)" },
];

interface ChristmasTreeProps {
  nameState: Cell<NameState>;
}

/**
 * Over Christmas and the New Year the pen draws a small tree above the start of
 * the name, once the name and its marks are done: some ground, the trunk, then one long
 * stroke up to the top, the star, and the baubles.
 */
export function ChristmasTree(props: ChristmasTreeProps) {
  const { nameState } = props;
  const isUp = Cell.source(false);
  const isDrawn = Cell.derived(() => nameState.get() === "written");
  const isSettled = Cell.derived(() => nameState.get() === "static");

  // Checked after hydration, so the prerendered page never depends on the
  // build's date.
  onSetup(() => isUp.set(isChristmasTime()));

  return If(isUp, () => (
    <svg
      viewBox="0 0 100 142"
      fill="none"
      stroke-width="6.4"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={[
        classes.tree,
        { [classes.treeDrawn]: isDrawn, [classes.treeSettled]: isSettled },
      ]}
    >
      <path
        pathLength={1}
        d="M12 138 C 30 133, 44 137, 58 136 C 70 135, 78 134, 90 137"
        class={classes.treeGround}
      />
      <path pathLength={1} d="M50 133 L51 119" class={classes.treeTrunk} />
      <path
        pathLength={1}
        d="M95 102 C74 115, 38 120, 8 111 C40 107, 76 97, 87 79 C69 90, 40 95, 17 87 C43 81, 69 71, 77 57 C62 65, 42 68, 26 62 C43 57, 60 50, 66 39 C57 44, 45 46, 34 42 C41 38, 47 32, 50 24"
        class={classes.treeBranches}
      />
      {For(BAUBLES, (bauble, index) => (
        <circle
          cx={bauble.x}
          cy={bauble.y}
          r={6.2}
          class={classes.treeBauble}
          style={{ fill: bauble.color, "--index": index }}
        />
      ))}
      <path
        pathLength={1}
        d="M50 3 L53 10 L61 11 L55 16 L57 24 L50 20 L43 24 L45 16 L39 11 L47 10 Z"
        class={classes.treeStar}
      />
    </svg>
  ));
}
