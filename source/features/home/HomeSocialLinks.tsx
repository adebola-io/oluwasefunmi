import { BlueskyIcon } from "@/components/icons/bluesky";
import { GitHubIcon } from "@/components/icons/github";
import { PaperIcon } from "@/components/icons/paper";
import { BusayomiIcon } from "@/components/icons/busayomi";
import { PinIcon } from "@/components/icons/pin";
import { ThreadsIcon } from "@/components/icons/threads";
import { XIcon } from "@/components/icons/x";
import classes from "./HomePage.module.css";
import { For } from "retend";
import { Link } from "retend/router";

const socialLinks = [
  {
    label: "X",
    href: "https://www.twitter.com/adebola_io",
    icon: XIcon,
  },
  {
    label: "Bluesky",
    href: "https://bsky.app/profile/oluwasefunmi.com",
    icon: BlueskyIcon,
  },
  {
    label: "Threads",
    href: "https://www.threads.net/@adebola_io",
    icon: ThreadsIcon,
  },
  {
    label: "GitHub",
    href: "https://www.github.com/adebola-io",
    icon: GitHubIcon,
  },
];

const pageLinks = [
  {
    label: "Random Notes",
    href: "/random-notes",
    icon: PaperIcon,
  },
  {
    label: "Bookmarks",
    href: "/bookmarks",
    icon: PinIcon,
  },
  {
    label: "Busayomi",
    href: "/font",
    icon: BusayomiIcon,
  },
];

export function HomeSocialLinks() {
  return (
    <nav aria-label="Home links" class={classes.socialLinks}>
      <ul aria-label="Social links" class={classes.socialLinkGroup}>
        {For(socialLinks, (link) => {
          const Icon = link.icon;

          return (
            <li>
              <a
                href={link.href}
                title={link.label}
                aria-label={link.label}
                target="_blank"
                rel="noopener noreferrer"
                class={classes.socialLink}
              >
                <Icon />
              </a>
            </li>
          );
        })}
      </ul>

      <ul aria-label="Page links" class={classes.socialLinkGroup}>
        {For(pageLinks, (link) => {
          const Icon = link.icon;

          return (
            <li>
              <Link
                href={link.href}
                title={link.label}
                aria-label={link.label}
                class={classes.socialLink}
              >
                <Icon />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
