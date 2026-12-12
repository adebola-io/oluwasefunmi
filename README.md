# oluwasefunmi

Personal portfolio and UI experiments.

## Setup

```bash
bun install
bun run dev
```

## Structure

- `source/app/` - App bootstrap and route registration
- `source/api/` - Worker routes: the bookmarks API and the 301s from the old list pages to their home tabs
- `source/features/home/` - Home page (doop "Portfolio" canvas): sticky hero with the pen-written name, Playground/Works/Notes/Bookmarks tabs (`?tab=`), bookmarks paged from the API, the June 28 celebration
- `source/features/playground/` - The experiments (listed on the home Playground tab)
- `source/features/bookmarks/` - Bookmark data, thumbnails manifest and the paging API
- `source/features/font/` - Busayomi font page
- `source/features/notes/` - Note pages (listed on the home Notes tab)
- `source/components/` - Shared UI and layout primitives (doodle field, back navigation)
- `source/content/` - MDX notes (blog posts)
- `public/images/home/playground/` - A looping screen recording of each experiment (H.264 MP4, filmed at 2x) and its first frame as a WebP poster (also what reduced motion shows)
- `public/images/bookmarks/` - Local bookmark previews (`node scripts/bookmark-thumbnails.mjs` after adding bookmarks)

## Scripts

- `dev` - Start dev server (port 5229)
- `build` - Production build
- `preview` - Preview build
