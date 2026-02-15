# CLAUDE.md

## Project Overview

Delta CPA Group veterinary accounting marketing website. A static Next.js site with two pages targeting veterinary practice owners for accounting, tax, and CFO services. No backend, no database, no authentication — purely a marketing/landing page site.

## Tech Stack

- **Framework**: Next.js 15.5.3 (App Router, not Pages Router)
- **Language**: TypeScript 5 (strict mode)
- **React**: 19.1.0
- **Styling**: Tailwind CSS 4 with CSS custom properties (OKLCH color space) in `app/globals.css`
- **UI Components**: shadcn/ui (new-york style) — 47 Radix-based components in `components/ui/`
- **Icons**: lucide-react
- **Bundler**: Turbopack (used for both dev and build via `--turbopack` flag)
- **Package Manager**: Bun (bun.lock present), but npm scripts in package.json
- **Deployment**: Vercel

## Commands

```bash
npm run dev          # Start dev server with Turbopack
npm run build        # Production build with Turbopack
npm start            # Start production server
npm run lint         # Run ESLint (next/core-web-vitals + next/typescript)
```

## Project Structure

```
app/
  layout.tsx          # Root layout — Inter font, global metadata
  page.tsx            # Home landing page (client component)
  globals.css         # Tailwind imports, CSS design tokens (light/dark), base styles
  vets/
    page.tsx          # Veterinary services detail page (client component)
components/
  ui/                 # shadcn/ui library (47 components) — do not hand-edit
hooks/
  use-mobile.ts       # useIsMobile() hook (768px breakpoint) — currently unused
lib/
  utils.ts            # cn() utility (clsx + tailwind-merge)
public/
  logo.png            # Delta CPA Group logo
  *.svg               # Misc icons (file, globe, next, vercel, window)
```

## Routes

| Path    | File               | Description                                  |
|---------|--------------------|----------------------------------------------|
| `/`     | `app/page.tsx`     | Landing page — hero, how it works, guarantee, cohort dates |
| `/vets` | `app/vets/page.tsx`| Full service page — KPIs, tiers, pricing, FAQ, contact form |

No API routes exist. No dynamic routes.

## Architecture Decisions

- **Both pages are client components** (`'use client'`). Server components are only the root layout.
- **All content is hardcoded in JSX** — no CMS, no JSON data files, no fetch calls.
- **Contact form** on `/vets` is not wired to any backend — inputs exist but no submit handler.
- **No state management library** — only `useState` for FAQ expand/collapse on `/vets`.
- **shadcn/ui components** are scaffolded via the CLI into `components/ui/`. These are source-owned (not node_modules), but should be treated as library code — update via `npx shadcn@latest add <component>`, not by hand.
- **Path aliases**: `@/*` maps to project root (configured in `tsconfig.json`).

## Styling Conventions

- **Utility-first Tailwind** directly in JSX — no separate CSS files beyond `globals.css`.
- **Brand colors used in JSX** (not from the CSS variable system):
  - Teal-500/600: Primary CTAs and accents
  - Blue-900/800: Hero gradients and section headers
  - Slate-900/600/50: Text, neutral backgrounds
- **CSS variables in `globals.css`** define the shadcn/ui theme tokens (background, foreground, card, border, etc.) using OKLCH. Dark mode variables exist but no toggle is implemented.
- **Responsive**: Tailwind breakpoint prefixes (`md:`, `lg:`). Grids are currently hardcoded to desktop (e.g., `grid-cols-3`, `grid-cols-5`) without responsive fallbacks on some sections.
- **Layout max-width**: `max-w-7xl mx-auto px-6` is the consistent container pattern.

## Key Patterns

- **Navigation**: Duplicated in both pages (sticky nav with logo + login link). Not extracted into a shared component.
- **Footer**: Duplicated in both pages. Not extracted into a shared component.
- **Button usage**: shadcn `<Button>` component with inline Tailwind overrides for brand colors.
- **Icons**: Imported individually from `lucide-react` (e.g., `ArrowRight`, `Shield`, `CheckCircle2`).
- **Links**: Next.js `<Link>` for internal navigation; `<a>` for mailto/tel.
- **Images**: Next.js `<Image>` for the logo only.

## Dependencies of Note

Installed but **not currently used** in page code:
- `react-hook-form` + `@hookform/resolvers` + `zod` (form validation)
- `motion` (animations)
- `recharts` (charts)
- `next-themes` (theme switching)
- `sonner` (toasts)
- `date-fns` + `react-day-picker` (date picking)
- `react-resizable-panels`

These are available for future features.

## Lint / Type Checking

- ESLint config: `eslint.config.mjs` — flat config extending `next/core-web-vitals` and `next/typescript`.
- TypeScript: strict mode, `noEmit`, bundler module resolution.
- No Prettier config — formatting is not enforced.
- No test framework configured.

## When Making Changes

1. **Content edits**: Modify JSX directly in `app/page.tsx` or `app/vets/page.tsx`.
2. **New pages**: Create `app/<route>/page.tsx`. Use `'use client'` if interactivity is needed.
3. **New UI components**: Add via `npx shadcn@latest add <component>`. Do not create components in `components/ui/` manually.
4. **Custom components**: Place in `components/` (outside `ui/`). None exist yet.
5. **Shared layouts**: If extracting nav/footer, create components in `components/` and import into `app/layout.tsx` or individual pages.
6. **Adding API routes**: Create `app/api/<route>/route.ts` files.
7. **Environment variables**: None are configured. If adding, use `.env.local` (gitignored).

## Known Gaps

- Contact form has no submission logic.
- Nav and footer are duplicated across pages, not shared components.
- Some grid layouts lack mobile-responsive breakpoints.
- `globals.css` hides the Next.js error overlay (`nextjs-portal { display: none; }`) — errors only visible in the console.
- Copyright year is hardcoded to 2025 in both footers.
