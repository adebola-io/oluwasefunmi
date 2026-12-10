import { Link } from "retend/router";
import uiClasses from "@/components/ui/ui.module.css";
import { PlaygroundHeading } from "@/features/playground/PlaygroundHeading";
import { SelectedWorksHeading } from "@/features/works/SelectedWorksHeading";
import classes from "./HomePage.module.css";
import { PlaygroundPreviewList } from "./PlaygroundPreviewList";
import { WorksPreviewList } from "./WorksPreviewList";

export const HomePreviewSections = () => {
  return (
    <div class={classes.previewSections}>
      <section
        aria-labelledby="playground-preview"
        class={classes.previewSection}
      >
        <div id="playground-preview" class={uiClasses.sectionHeading}>
          <h2 class={uiClasses.sectionHeadingContent}>
            <PlaygroundHeading />
          </h2>
          <Link href="/playground" data-pill-link class={classes.viewAllLink}>
            View all
          </Link>
        </div>
        <PlaygroundPreviewList />
      </section>

      <section aria-labelledby="works-preview" class={classes.previewSection}>
        <div id="works-preview" class={uiClasses.sectionHeading}>
          <h2 class={uiClasses.sectionHeadingContent}>
            <SelectedWorksHeading />
          </h2>
          <Link href="/works" data-pill-link class={classes.viewAllLink}>
            View all
          </Link>
        </div>
        <WorksPreviewList />
      </section>
    </div>
  );
};
