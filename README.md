# oluwasefunmi

Personal portfolio and UI experiments.

## Setup

```bash
bun install
bun run dev
```

## Structure

- `source/app/` - App bootstrap and route registration (blank slate: a single empty home page)
- `source/api/` - API endpoint registration and endpoint modules
- `source/features/playground/` - Preserved playground projects, off-route until rewired
- `source/features/notes/components/` - Preserved blog support component (`NoteMetadata`)
- `source/components/` - Shared UI and layout primitives
- `source/content/` - Preserved blog post MDX
- `source/data/` - Static datasets and media mappings

## Scripts

- `dev` - Start dev server (port 5229)
- `build` - Production build
- `preview` - Preview build
