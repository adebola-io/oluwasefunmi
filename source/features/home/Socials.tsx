import { For } from "retend";
import { Link } from "retend/router";
import { BusayomiIcon } from "@/components/icons/busayomi";
import { BlueskyIcon } from "@/components/icons/bluesky";
import { GitHubIcon } from "@/components/icons/github";
import { ThreadsIcon } from "@/components/icons/threads";
import { XIcon } from "@/components/icons/x";
import classes from "./HomePage.module.css";

export function Socials() {
  const socials = [
    {
      label: "X",
      href: "https://www.twitter.com/adebola_io",
      icon: <XIcon />,
    },
    {
      label: "Bluesky",
      href: "https://bsky.app/profile/oluwasefunmi.com",
      icon: <BlueskyIcon />,
    },
    {
      label: "Threads",
      href: "https://www.threads.net/@adebola_io",
      icon: <ThreadsIcon />,
    },
    {
      label: "GitHub",
      href: "https://www.github.com/adebola-io",
      icon: <GitHubIcon />,
    },
  ];

  return (
    <nav class={classes.socials} aria-label="Elsewhere">
      <Link
        class={classes.logo}
        href="/font"
        aria-label="Busayomi"
        title="Busayomi"
      >
        <BusayomiIcon width="18" height="18" />
      </Link>
      <span class={classes.socialDivider} aria-hidden="true" />
      {For(socials, (social) => (
        <a
          class={classes.logo}
          href={social.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={social.label}
          title={social.label}
        >
          {social.icon}
        </a>
      ))}
    </nav>
  );
}
