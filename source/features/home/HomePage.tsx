import { Cell, onSetup } from "retend";
import type { RouteComponent } from "retend/router";
import type { PageMeta } from "retend-server/client";
import { SITE_URL } from "@/shared/constants";
import { Doodles, MobileDoodles } from "./Doodles";
import { HomeHero } from "./HomeHero";
import { HomeTabs } from "./HomeTabs";
import { Socials } from "./Socials";
import { TabPanels } from "./TabPanels";
import type { TabId } from "./data";
import { readTabFromUrl } from "./tabUrl";
import classes from "./HomePage.module.css";

const HomePage: RouteComponent<PageMeta> = () => {
  const activeTab = Cell.source<TabId>("playground");

  // A shared or refreshed link should open the same panel. This runs after
  // hydration, so the server-rendered markup and the client agree.
  onSetup(() => {
    const tab = readTabFromUrl();
    if (tab) {
      activeTab.set(tab);
    }
  });

  return (
    <div class={classes.page}>
      <div class={classes.frame}>
        <div class={classes.doodles}>
          <span class={classes.doodlesDesktop}>
            <Doodles />
          </span>
          <span class={classes.doodlesMobile}>
            <MobileDoodles />
          </span>
        </div>

        {/* Inside the layout, so the icons follow the content column when it
            is capped on a portrait window. */}
        <div class={classes.layout}>
          <Socials />
          <HomeHero />

          <section class={classes.sections} aria-label="Sections">
            <HomeTabs activeTab={activeTab} />
            <TabPanels activeTab={activeTab} />
          </section>
        </div>
      </div>
    </div>
  );
};

HomePage.metadata = () => {
  return {
    title: "Oluwasefunmi | Software Engineer",
    description:
      "Software engineer working on expressive interfaces, frontend systems, motion, devtools and interaction-heavy experiments.",
    ogTitle: "Oluwasefunmi | Software Engineer",
    ogDescription:
      "Software engineer working on expressive interfaces, frontend systems, motion, devtools and interaction-heavy experiments.",
    ogImage: `${SITE_URL}/og/home.png`,
    twitterTitle: "Oluwasefunmi | Software Engineer",
    twitterDescription:
      "Software engineer working on expressive interfaces, frontend systems, motion, devtools and interaction-heavy experiments.",
    twitterImage: `${SITE_URL}/og/home.png`,
  };
};

export default HomePage;
