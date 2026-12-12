import { Cell, For, onConnected } from "retend";
import type { BusayomiPen } from "@/vendor/busayomi-writer.js";
import { characterGroups } from "./fontData";
import { loadWriter, penColor } from "./loadWriter";
import classes from "./FontPage.module.css";

interface CharacterTileProps {
  char: string;
  selected: Cell<string>;
  onSelect: (char: string) => void;
}

function CharacterTile(props: CharacterTileProps) {
  const { char, selected, onSelect } = props;
  const pressed = Cell.derived(() => String(selected.get() === char));
  const handleClick = () => {
    onSelect(char);
  };

  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={`Write ${char}`}
      class={classes.tile}
      onClick={handleClick}
    >
      {char}
    </button>
  );
}

/**
 * Every character in the font. Picking one has the pen write it, with all its
 * versions side by side for the small letters.
 */
export function CharacterGrid() {
  const selected = Cell.source("B");
  const stageRef = Cell.source<HTMLElement | null>(null);
  const select = (char: string) => {
    selected.set(char);
  };

  onConnected(stageRef, (stage) => {
    let cancelled = false;
    let pens: BusayomiPen[] = [];
    // Hold the first letter until the panel scrolls into view, so it is
    // written while someone is looking at it.
    let seen = false;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.some((entry) => {
        return entry.isIntersecting;
      });
      if (seen || !visible) {
        return;
      }
      seen = true;
      observer.disconnect();
      pens.forEach((pen) => {
        pen.play();
      });
    });
    observer.observe(stage);

    const show = async (char: string) => {
      const writer = await loadWriter();
      if (cancelled) {
        return;
      }
      if (!writer) {
        // Without the pen, show the character set in the font.
        stage.textContent = char;
        return;
      }
      pens.forEach((pen) => {
        pen.destroy();
      });
      stage.replaceChildren();
      const name = writer.data.cmap[char];
      if (!name) {
        return;
      }
      const versions = [name, `${name}.alt1`, `${name}.alt2`].filter((v) => {
        return writer.data.glyph(v);
      });
      const fontSize = parseFloat(getComputedStyle(stage).fontSize);
      pens = versions.map((version) => {
        const cell = document.createElement("div");
        cell.className = classes.stageCell;
        stage.append(cell);
        return writer.write(cell, [version], {
          fontSize,
          color: penColor(),
          speed: 3,
          maxWidth: 0,
          delay: 100,
          autoplay: seen,
        });
      });
    };

    void show(selected.get());
    selected.listen((char) => {
      void show(char);
    });
    return () => {
      cancelled = true;
      observer.disconnect();
      pens.forEach((pen) => {
        pen.destroy();
      });
    };
  });

  return (
    <section aria-label="Characters" class={classes.section}>
      <div ref={stageRef} aria-hidden="true" class={classes.stage} />
      <div class={classes.groups}>
        {For(characterGroups, (group) => (
          <div role="group" aria-label={group.label} class={classes.group}>
            <div class={classes.tiles}>
              {For(group.chars, (char) => (
                <CharacterTile
                  char={char}
                  selected={selected}
                  onSelect={select}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
