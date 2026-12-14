import { BanIcon } from "@/components/icons/ban";
import { FONT_EMAIL, FONT_OWNER } from "./fontData";
import classes from "./FontPage.module.css";

/** Who may do what with the font, and the trademark line under it. */
export function FontLicence() {
  return (
    <section aria-label="Licence" class={classes.licence}>
      <ul class={classes.licenceRows}>
        <li class={classes.licenceRow}>
          <span>Personal use</span>
          <span class={classes.licenceValue}>Free</span>
        </li>
        <li class={classes.licenceRow}>
          <span>Commercial use</span>
          <a href={`mailto:${FONT_EMAIL}`} class={classes.licenceLink}>
            Paid licence, by email
          </a>
        </li>
        <li class={classes.licenceRow}>
          <span>Sharing, selling or editing the font files</span>
          <span class={[classes.licenceValue, classes.withIcon]}>
            <BanIcon />
            Not allowed
          </span>
        </li>
      </ul>
      <p class={classes.legal}>Busayomi&trade; &copy; 2026 {FONT_OWNER}</p>
    </section>
  );
}
