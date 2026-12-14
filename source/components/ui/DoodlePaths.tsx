import { For } from "retend";
import { makeTile, type DoodlePath, type DoodleTile } from "./doodles";

interface DoodlePathsProps {
  paths: DoodlePath[];
}

interface DoodleTilePatternProps {
  id: string;
  tile: DoodleTile;
}

export function DoodlePaths(props: DoodlePathsProps) {
  const { paths } = props;
  return (
    <>
      {For(paths, (doodle) => (
        <path
          transform={doodle.t}
          d={doodle.d}
          stroke-width={doodle.sw}
          vector-effect="non-scaling-stroke"
        />
      ))}
    </>
  );
}

// Tiles are built once per tile setting and shared by every field.
const tiles = new Map<DoodleTile, DoodlePath[]>();
function tilePaths(tile: DoodleTile) {
  let paths = tiles.get(tile);
  if (!paths) {
    paths = makeTile(tile);
    tiles.set(tile, paths);
  }
  return paths;
}

/** The seeded tile as an SVG pattern, inked like the hand-placed marks. */
export function DoodleTilePattern(props: DoodleTilePatternProps) {
  const { id, tile } = props;
  const size = String(tile.cell * tile.cells);
  return (
    <pattern
      id={id}
      patternUnits="userSpaceOnUse"
      width={size}
      height={size}
      stroke="currentColor"
      stroke-width="2.5"
    >
      <DoodlePaths paths={tilePaths(tile)} />
    </pattern>
  );
}
