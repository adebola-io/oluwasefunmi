# oluwasefunmi

Personal portfolio and UI experiments.

## Setup

```bash
bun install
bun run dev
```

## Structure

- `source/app/` - App bootstrap and route registration
- `source/api/` - API endpoint registration and endpoint modules
- `source/features/home/` - Home page (built from the doop "Portfolio" canvas): split hero, Playground/Works/Notes/Bookmarks tabs
- `source/features/playground/` - Playground list page and the individual experiment projects
- `source/features/works/` - Works listing page
- `source/features/bookmarks/` - Bookmarks page and data
- `source/features/font/` - Busayomi font page
- `source/features/notes/` - Notes index and note detail pages
- `source/components/` - Shared UI and layout primitives
- `source/content/` - MDX notes (blog posts)
- `source/data/` - Static datasets and media mappings
- `public/images/home/` - Home page card pictures and logos

## Scripts

- `dev` - Start dev server (port 5229)
- `build` - Production build
- `preview` - Preview build
