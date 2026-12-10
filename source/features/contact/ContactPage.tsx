import { Link, type RouteComponent } from "retend/router";
import classes from "./ContactPage.module.css";
import { SITE_URL } from "@/shared/constants";

const Contact: RouteComponent = () => {
  return (
    <div class={classes.page}>
      <div class={classes.container}>
        <p class={classes.intro}>
          Got a cool idea or a big dream? Don't just sit on it! Hit me up, and
          let's turn it into something awesome together. You can reach me at:
        </p>
        <h1 class={classes.emailLink}>
          <a href="mailto:adebolaakomolafe@gmail.com">
            adebolaakomolafe@gmail.com
          </a>
        </h1>
        <br />

        <Link
          href="/oluwasefunmi-akomolafe.pdf"
          data-pill-link
          target="_blank"
          rel="noopener noreferrer"
          class={classes.resume}
        >
          read my resume →
        </Link>

        <div class={classes.socials}>
          <a
            href="https://www.twitter.com/adebola_io"
            target="_blank"
            rel="noopener noreferrer"
            class={classes.socialLink}
          >
            twitter
          </a>
          <a
            href="https://www.linkedin.com/in/oluwasefunmi-akomolafe-3a6a42214/"
            target="_blank"
            rel="noopener noreferrer"
            class={classes.socialLink}
          >
            linkedin
          </a>
          <a
            href="https://bsky.app/profile/oluwasefunmi.com"
            target="_blank"
            rel="noopener noreferrer"
            class={classes.socialLink}
          >
            bluesky
          </a>
          <a
            href="https://www.github.com/adebola-io"
            target="_blank"
            rel="noopener noreferrer"
            class={classes.socialLink}
          >
            github
          </a>
        </div>
      </div>
    </div>
  );
};

Contact.metadata = () => ({
  title: "Contact | Oluwasefunmi Akomolafe",
  description:
    "Get in touch with Oluwasefunmi Akomolafe. Let's collaborate on your next project.",
  ogTitle: "Contact | Oluwasefunmi Akomolafe",
  ogDescription:
    "Get in touch with Oluwasefunmi. Let's collaborate on your next project.",
  ogImage: `${SITE_URL}/og/contact-me.png`,
  twitterTitle: "Contact | Oluwasefunmi Akomolafe",
  twitterDescription:
    "Get in touch with Oluwasefunmi. Let's collaborate on your next project.",
  twitterImage: `${SITE_URL}/og/contact-me.png`,
});

export default Contact;
