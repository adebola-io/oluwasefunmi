import type { DoodlePath, DoodleTile } from "./doodles";
import { DoodlePaths, DoodleTilePattern } from "./DoodlePaths";
import classes from "./DoodleField.module.css";

/**
 * Faint doodles from edge to edge of the screen. The design's board sits
 * centred at the top, lined up with the centred content column, and keeps
 * its hand-placed marks clear of the text; a seeded tile of the same marks
 * covers everything around it, with the board cut out.
 */
interface DoodleFieldProps {
  /** Unique on the page: names the field's pattern and mask. */
  id: string;
  /** The design's hand-placed marks, in board coordinates. */
  board: DoodlePath[];
  boardWidth: number;
  boardHeight: number;
  /** The seeded tile that fills everything outside the board. */
  tile: DoodleTile;
  class?: string;
}

/**
 * Fixed behind the page, for layouts whose content stays put while a
 * column scrolls. Below the board's width it shrinks with the window, as
 * the layout's columns do.
 */
export function WindowDoodleField(props: DoodleFieldProps) {
  const { id, board, boardWidth, boardHeight, tile, class: className } = props;
  const patternId = `${id}-tile`;
  const maskId = `${id}-board`;
  // Three boards wide and as tall as the screens it must cover, with the
  // board in the middle third.
  const width = String(boardWidth * 3);
  const height = String(Math.round(boardWidth * 1.875));

  return (
    <svg
      class={[classes.field, classes.window, className]}
      style={{ "--board-w": `${boardWidth}px` }}
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <defs>
        <DoodleTilePattern id={patternId} tile={tile} />
        <mask id={maskId}>
          <rect width={width} height={height} fill="white" />
          <rect
            x={String(boardWidth)}
            y="0"
            width={String(boardWidth)}
            height={String(boardHeight)}
            fill="black"
          />
        </mask>
      </defs>
      <g class={classes.ink}>
        <rect
          width={width}
          height={height}
          fill={`url(#${patternId})`}
          stroke="none"
          mask={`url(#${maskId})`}
        />
        <g transform={`translate(${boardWidth} 0)`}>
          <DoodlePaths paths={board} />
        </g>
      </g>
    </svg>
  );
}

/** Over the whole page (its parent must be positioned), scrolling with it. */
export function PageDoodleField(props: DoodleFieldProps) {
  const { id, board, boardWidth, boardHeight, tile, class: className } = props;
  const patternId = `${id}-tile`;
  const maskId = `${id}-board`;
  const half = boardWidth / 2;

  return (
    <svg
      class={[classes.field, classes.page, className]}
      aria-hidden="true"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <defs>
        <DoodleTilePattern id={patternId} tile={tile} />
        <mask id={maskId}>
          <rect width="100%" height="100%" fill="white" />
          <g class={classes.centre}>
            <rect
              x={String(-half)}
              y="0"
              width={String(boardWidth)}
              height={String(boardHeight)}
              fill="black"
            />
          </g>
        </mask>
      </defs>
      <g class={classes.ink}>
        <rect
          width="100%"
          height="100%"
          fill={`url(#${patternId})`}
          stroke="none"
          mask={`url(#${maskId})`}
        />
        <g class={classes.centre}>
          <g transform={`translate(${-half} 0)`}>
            <DoodlePaths paths={board} />
          </g>
        </g>
      </g>
    </svg>
  );
}
