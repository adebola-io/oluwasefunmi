import type { RouteComponent } from "retend/router";
import type { PageMeta } from "retend-server/client";
import { DownloadIcon } from "@/components/icons/download";
import { useBackNavigation } from "@/components/layout/useBackNavigation";
import { SITE_URL } from "@/shared/constants";
import { CharacterGrid } from "./CharacterGrid";
import { FontDoodles } from "./FontDoodles";
import { FONT_ZIP } from "./fontData";
import { FontLicence } from "./FontLicence";
import { TryIt } from "./TryIt";
import { WrittenTitle } from "./WrittenTitle";
import classes from "./FontPage.module.css";

const DESCRIPTION =
  "Busayomi, a handwriting font by Oluwasefunmi Akomolafe. Free for personal use.";

function BackLink() {
  const back = useBackNavigation("/");
  return (
    <a
      href={back.href}
      class={classes.back}
      title={back.label}
      onClick={back.handleClick}
    >
      &larr; {back.label}
    </a>
  );
}

const FontPage: RouteComponent<PageMeta> = () => {
  return (
    <div class={classes.page}>
      <FontDoodles />
      <div class={classes.layout}>
        <BackLink />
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
            class={classes.download}
          >
            <DownloadIcon />
            <span class={classes.downloadLabel}>Download</span>
          </a>
        </header>

        <div class={classes.main}>
          <TryIt />

          <section aria-label="Sizes" class={classes.specimen}>
            <p class={classes.sizeL}>Sphinx of black quartz, judge my vow.</p>
            <p class={classes.sizeM}>
              Pack my box with five dozen liquor jugs.
            </p>
            <p class={classes.sizeS}>
              ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789
            </p>
          </section>

          <CharacterGrid />
        </div>

        {/* Under the title beside the letters; last of all on a phone. */}
        <FontLicence />
      </div>
    </div>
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
