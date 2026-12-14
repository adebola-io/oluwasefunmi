import type { RouteComponent, ObjectToMap } from "retend/router";
import { useRouter } from "retend/router";
import { useBackNavigation } from "@/components/layout/useBackNavigation";
import type { PageMeta } from "retend-server/client";
import type { Note } from "@/shared/types";
import { SITE_URL } from "@/shared/constants";
import classes from "./RandomNotePage.module.css";

const RandomNote: RouteComponent<PageMeta<Note>> = () => {
  const router = useRouter();
  const currentRoute = router.getCurrentRoute();
  const metadata = currentRoute.get().metadata as ObjectToMap<PageMeta<Note>>;
  const content = metadata.get("misc");
  // Back to wherever the visitor came from; landing here, the Notes tab.
  const back = useBackNavigation("/?tab=notes");
  const backLink = (
    <a
      href={back.href}
      title={back.label}
      data-pill-link
      class={classes.backLink}
      onClick={back.handleClick}
    >
      ← {back.label}
    </a>
  );

  if (!content) {
    return (
      <div class={classes.page}>
        <div class={classes.container}>
          {backLink}
          <div class={classes.notFound}>
            <h1>Note not found.</h1>
            <p>The note you're looking for doesn't exist.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div class={classes.page}>
      <div class={classes.container}>
        {backLink}
        <article class={classes.article}>
          <content.default />
        </article>
      </div>
    </div>
  );
};

RandomNote.metadata = async (routeData) => {
  const slug = routeData.params.get("slug");
  const content = (await import(`@/content/notes/${slug}/page.mdx`)) as Note;

  return {
    title: `${content.title} - random notes`,
    ogTitle: `${content.title} - random notes`,
    twitterTitle: `${content.title} - random notes`,
    ogType: "article",
    twitterDescription: content.description,
    description: content.description,
    ogDescription: content.description,
    author: "Oluwasefunmi Akomolafe",
    ogImage: content.ogImage?.startsWith("http")
      ? content.ogImage
      : `${SITE_URL}${content.ogImage}`,
    twitterImage: content.ogImage?.startsWith("http")
      ? content.ogImage
      : `${SITE_URL}${content.ogImage}`,
    misc: content,
  };
};

export default RandomNote;
