import { Cell } from "retend";
import { useRouteQuery, useRouter, type RouteComponent } from "retend/router";
import type { PageMeta } from "retend-server/client";
import { getNotesIndex } from "@/features/notes/notesIndex";
import type { NotePreviewProps } from "@/shared/types";
import { SITE_URL } from "@/shared/constants";
import { BirthdayCelebration } from "./BirthdayCelebration";
import { HomeDoodles } from "./Doodles";
import { HomeHero } from "./HomeHero";
import { HomeTabs } from "./HomeTabs";
import { Socials } from "./Socials";
import { TabPanels } from "./TabPanels";
import { DEFAULT_TAB, isTabId, type HomeCard, type TabId } from "./data";
import classes from "./HomePage.module.css";

interface HomeMisc {
  notes: NotePreviewProps[];
}

function toNoteCard(note: NotePreviewProps): HomeCard {
  return {
    title: note.title,
    subtitle: note.dateStr,
    date: note.date,
    href: `/random-notes/${note.id}`,
    // Notes get their own pictures in time; never the generated OG image.
    image: { kind: "none", alt: "" },
  };
}

const HomePage: RouteComponent<PageMeta<HomeMisc>> = (props) => {
  const { metadata } = props;
  const router = useRouter();
  const query = useRouteQuery();
  const tabParam = query.get("tab");
  const panelsRef = Cell.source<HTMLElement | null>(null);
  const expressive = Cell.source(true);
  const plain = Cell.derived(() => !expressive.get());

  // The open tab lives in the address (?tab=works), so a refresh or a shared
  // link opens the same one, and "back" from an experiment returns to it.
  const activeTab = Cell.derived<TabId>(() => {
    const value = tabParam.get();
    return isTabId(value) ? value : DEFAULT_TAB;
  });

  const notes = Cell.derived(() => {
    const misc = metadata.get("misc") as HomeMisc | undefined;
    return (misc?.notes ?? []).map(toNoteCard);
  });

  const selectTab = async (tab: TabId) => {
    if (tab === activeTab.get()) return;
    // Replaced, not pushed: a tab is a view of this page, not a step back
    // through.
    await router.navigate(tab === DEFAULT_TAB ? "/" : `/?tab=${tab}`, {
      replace: true,
    });
    // Scrolled down past the tabs, the new tab starts at its top.
    const panels = panelsRef.get();
    if (panels && panels.getBoundingClientRect().top < 0) {
      panels.scrollIntoView({ block: "start" });
    }
  };

  const handleSelect = (tab: TabId) => {
    void selectTab(tab);
  };

  const toggleExpressive = () => {
    expressive.set(!expressive.get());
  };

  return (
    <div class={[classes.page, { [classes.pagePlain]: plain }]}>
      <HomeDoodles />
      <BirthdayCelebration />

      <div class={classes.layout}>
        <Socials />
        <div class={classes.heroColumn}>
          <HomeHero
            expressive={expressive}
            onToggleExpressive={toggleExpressive}
          />
        </div>

        <section aria-label="Sections" class={classes.sections}>
          <HomeTabs activeTab={activeTab} onSelect={handleSelect} />
          <TabPanels ref={panelsRef} activeTab={activeTab} notes={notes} />
        </section>
      </div>
    </div>
  );
};

const TITLE = "Oluwasefunmi | Software Engineer";
const DESCRIPTION =
  "Software engineer working on expressive interfaces, frontend systems, motion, devtools and interaction-heavy experiments.";

HomePage.metadata = async () => {
  return {
    title: TITLE,
    description: DESCRIPTION,
    ogTitle: TITLE,
    ogDescription: DESCRIPTION,
    ogImage: `${SITE_URL}/og/home.png`,
    twitterTitle: TITLE,
    twitterDescription: DESCRIPTION,
    twitterImage: `${SITE_URL}/og/home.png`,
    misc: { notes: await getNotesIndex() },
  };
};

export default HomePage;
