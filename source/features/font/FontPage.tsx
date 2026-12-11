import type { RouteComponent } from "retend/router";
import type { PageMeta } from "retend-server/client";
import {
  SimpleListBackLink,
  SimpleListPageLayout,
} from "@/components/layout/SimpleListPage";
import uiClasses from "@/components/ui/ui.module.css";
import { BanIcon } from "@/components/icons/ban";
import { DownloadIcon } from "@/components/icons/download";
import { SITE_URL } from "@/shared/constants";
import { CharacterGrid } from "./CharacterGrid";
import { FONT_EMAIL, FONT_OWNER, FONT_ZIP } from "./fontData";
import { TryIt } from "./TryIt";
import { WrittenTitle } from "./WrittenTitle";
import classes from "./FontPage.module.css";

const DESCRIPTION =
  "Busayomi, a handwriting font by Oluwasefunmi Akomolafe. Free for personal use.";

const FontPage: RouteComponent<PageMeta> = () => {
  return (
    <SimpleListPageLayout>
      <SimpleListBackLink href="/" label="back to home" />
      <header class={classes.header}>
        <h1 id="page-title" title="Busayomi" class={classes.title}>
          <span class={classes.visuallyHidden}>Busayomi</span>
          <WrittenTitle text="Busayomi" />
        </h1>
        <a
          href={FONT_ZIP}
          download=""
          title="Download Busayomi"
          aria-label="Download Busayomi"
          data-pill-link
          class={classes.download}
        >
          <DownloadIcon />
          <span class={classes.downloadLabel}>Download</span>
        </a>
      </header>

      <TryIt />

      <section aria-label="Sizes" class={classes.section}>
        <div class={classes.specimen}>
          <p class={classes.sizeL}>Sphinx of black quartz, judge my vow.</p>
          <p class={classes.sizeM}>Pack my box with five dozen liquor jugs.</p>
          <p class={classes.sizeS}>
            ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789
          </p>
        </div>
      </section>

      <CharacterGrid />

      <section aria-label="Licence" class={classes.section}>
        <ul class={uiClasses.twoColumnList}>
          <li class={uiClasses.twoColumnItem}>
            <span>Personal use</span>
            <span class={uiClasses.subtleText}>Free</span>
          </li>
          <li class={uiClasses.twoColumnItem}>
            <span>Commercial use</span>
            <a href={`mailto:${FONT_EMAIL}`} class={classes.inlineLink}>
              Paid licence, by email
            </a>
          </li>
          <li class={uiClasses.twoColumnItem}>
            <span>Sharing, selling or editing the font files</span>
            <span class={`${uiClasses.subtleText} ${classes.withIcon}`}>
              <BanIcon />
              Not allowed
            </span>
          </li>
        </ul>
        <p class={classes.legal}>
          Busayomi&trade; &copy; 2026 {FONT_OWNER}
        </p>
      </section>
    </SimpleListPageLayout>
  );
};

FontPage.metadata = () => {
  return {
    title: "Busayomi | Oluwasefunmi Akomolafe",
    description: DESCRIPTION,
    ogTitle: "Busayomi | Oluwasefunmi Akomolafe",
    ogDescription: DESCRIPTION,
    ogImage: `${SITE_URL}/og/font.png`,
    twitterTitle: "Busayomi | Oluwasefunmi Akomolafe",
    twitterDescription: DESCRIPTION,
    twitterImage: `${SITE_URL}/og/font.png`,
  };
};

export default FontPage;
