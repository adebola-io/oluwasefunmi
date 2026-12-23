// Keeps the ride smooth on any computer. A frame that arrives late now and
// then looks worse than fewer frames at an even beat, so a screen faster than
// 60 Hz first drops to half or a third of its rate, which costs no sharpness.
// Only then is the picture drawn less sharply, a step at a time.

/** Shares of the full resolution, from sharpest to softest. */
const STEPS = [1, 0.85, 0.72, 0.6, 0.5];
/** Never drawn softer than this many pixels to a CSS pixel. */
const SOFTEST_RATIO = 0.7;
/** The longest wait between frames that is chosen on purpose: 55 a second. */
const LONGEST_BEAT = 1 / 55;
/** A gap this long is a hidden tab or a stall, and says nothing about speed. */
const STALL = 1;
/** Judged this often, given enough frames; on a crawl, without waiting for them. */
const WINDOW_SECONDS = 1;
const WINDOW_FRAMES = 20;
const CRAWL_SECONDS = 2;

export class Pace {
  /** Share of full resolution to draw at. */
  sharpness = 1;
  /** Draws once every this many screen refreshes. */
  private every = 1;
  /** The screen's own beat: the shortest wait it regularly manages. */
  private refresh = Number.POSITIVE_INFINITY;
  private gaps: number[] = [];
  private spent = 0;
  private slowWindows = 0;
  private firstStrain = 0;
  private isSettled = false;

  /** `ratio` is how many pixels are drawn to a CSS pixel at full sharpness. */
  constructor(private ratio: () => number) {}

  /**
   * Whether to draw on this refresh, or leave the last picture up. `gap` is the
   * time since the last drawn frame, in seconds.
   */
  shouldDraw(gap: number) {
    return this.every === 1 || gap >= (this.every - 0.5) * this.refresh;
  }

  /**
   * Takes the time since the last drawn frame, in seconds. Gives true when
   * `sharpness` has changed. `isBusy` marks frames that also carried a picture
   * to the graphics chip, which would make a fast computer look slow.
   */
  note(gap: number, isBusy: boolean) {
    if (this.isSettled || isBusy || gap <= 0 || gap > STALL) return false;
    this.gaps.push(gap);
    this.spent += gap;
    const isEnough =
      this.spent >= CRAWL_SECONDS ||
      (this.spent >= WINDOW_SECONDS && this.gaps.length >= WINDOW_FRAMES);
    if (!isEnough) return false;
    const { gaps, spent } = this;
    this.gaps = [];
    this.spent = 0;
    return this.judge(gaps, spent / gaps.length);
  }

  private judge(gaps: number[], average: number) {
    gaps.sort((a, b) => a - b);
    const usual = gaps[Math.floor(gaps.length * 0.2)] / this.every;
    this.refresh = Math.min(this.refresh, usual);
    const beat = this.refresh * this.every;
    const late = gaps.filter((gap) => gap > beat * 1.5).length / gaps.length;
    // A screen locked at 30 frames a second never counts as late, so a plainly
    // low rate counts by itself.
    if (late < 0.12 && average < 0.02) {
      this.slowWindows = 0;
      return false;
    }

    // One bad second can be another program, so wait for a second one.
    this.slowWindows++;
    if (this.slowWindows < 2) return false;
    this.slowWindows = 0;

    if (this.refresh * (this.every + 1) <= LONGEST_BEAT) {
      this.every++;
      return false;
    }
    return this.soften(average);
  }

  private soften(average: number) {
    const strain = average / Math.min(this.refresh * this.every, 1 / 60);
    const at = STEPS.indexOf(this.sharpness);
    if (at === 0) this.firstStrain = strain;
    // Far behind, a single step would only drag out the slow part.
    const wanted = Math.min(STEPS.length - 1, at + (strain > 1.8 ? 2 : 1));
    let next = wanted;
    while (next > at && STEPS[next] * this.ratio() < SOFTEST_RATIO) next--;
    if (next > at) {
      this.sharpness = STEPS[next];
      return true;
    }
    this.isSettled = true;
    // Drawing less sharply has not helped, so the graphics chip is not what is
    // slow (a battery saver holds some screens at 30). Give the detail back.
    if (at === 0 || strain < this.firstStrain * 0.93) return false;
    this.sharpness = 1;
    return true;
  }
}
