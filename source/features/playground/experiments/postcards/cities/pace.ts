import type { WebGLRenderer } from "three";

/**
 * Keeps the picture smooth: when frames run late it draws fewer pixels, and
 * gives them back when there is room. Once sharpness is at its lowest,
 * `onSlow` lets the scene itself draw less.
 */
export function createPace(
  renderer: WebGLRenderer,
  sharpest: number,
  onSlow: () => void
) {
  let ratio = sharpest;
  let total = 0;
  let frames = 0;
  let hold = 0;
  let slowSpells = 0;
  renderer.setPixelRatio(ratio);

  const use = (next: number, wait: number) => {
    ratio = next;
    hold = wait;
    renderer.setPixelRatio(ratio);
  };

  return {
    get ratio() {
      return ratio;
    },
    tick(seconds: number) {
      // A gap of over a second is a hidden tab, not a slow machine.
      if (seconds > 1) return;
      total += seconds;
      frames += 1;
      if (frames < 45 && (total < 1.5 || frames < 4)) return;
      const average = total / frames;
      total = frames = 0;
      if (hold > 0) {
        hold -= 1;
        return;
      }
      if (average > 0.0215 && ratio > 0.7) {
        use(Math.max(0.7, ratio * (average > 0.06 ? 0.6 : 0.86)), 1);
      } else if (average > 0.03) {
        slowSpells += 1;
        if (slowSpells > 1) {
          slowSpells = 0;
          hold = 1;
          onSlow();
        }
      } else {
        slowSpells = 0;
        if (average < 0.0172 && ratio < sharpest) {
          use(Math.min(sharpest, ratio * 1.07), 4);
        }
      }
    },
  };
}
