# DESIGN.md: Bilingual Creative Agency Platform

## Sources

- Service/content reference: https://temisbranding.com/
- Motion/UI reference: https://noomoagency.com/
- Capture date: 2026-09-04
- Evidence: live browser DOM inspection, computed typography/color inspection, full-page visual captures, and web crawl text.

The captures were used for analysis only and are not redistributed. No third-party logo, copy, image, or trademark is part of this project.

## Design Summary

An original editorial agency experience with calm confidence. Pages read as
directed scenes rather than stacked marketing blocks: oversized statements,
tight navigation, purposeful empty space, kinetic project media, and clear
transitions.

The identity is **Nawa Studio** (working name). The palette is a modern,
credible business set: dark blue for authority, pastel grey for calm surfaces,
and a restrained purple reserved for important actions and active states. Purple
is an accent, never the dominant page colour.

English is LTR and Arabic is RTL. Both directions are composed, not mirrored as
an afterthought.

## Observed Reference Signals

References were used for *principles only*. No third-party logo, copy, image,
layout or trademark is part of this project.

### Temis

- White editorial canvas, near-black typography, small accent.
- Business-first page order: positioning, client proof, services, work,
  recognition, team, testimonials, FAQ, contact.
- Large but approachable headings and clear conversion actions.

### Noomo

- Full-viewport presentation, minimal global navigation, very large narrative
  copy.
- Motion as structure: reveals, masking, scroll progress, media scaling.
- Project lists that behave more like an exhibition than a card grid.

## Design Tokens

Components must use the semantic variables, never raw hex. The names describe
role, not appearance, which is what lets one component serve both themes.

### Light theme

| Token | Value | Role |
| --- | --- | --- |
| `--canvas` | `#F4F5F8` | Page ground |
| `--surface` | `#FFFFFF` | Raised surface, cards, inputs |
| `--surface-2` | `#E8EAF0` | Pastel grey inset |
| `--brand` | `#101A33` | Dark blue authority band |
| `--brand-2` | `#17264A` | Secondary dark blue |
| `--ink` | `#111827` | Primary text |
| `--muted` | `#596174` | Secondary text |
| `--accent` | `#7967D8` | Purple accent, primary action |
| `--accent-soft` | `#DCD7F5` | Accent-tinted surface, active state |
| `--accent-hover` | `#6756C7` | Interactive hover |
| `--line` | `#D5D9E2` | Hairline border |
| `--success` / `--warning` / `--danger` | `#187A5B` / `#A56712` / `#B93845` | Status |

### Dark theme

| Token | Value |
| --- | --- |
| `--canvas` | `#081120` |
| `--surface` | `#0F1B31` |
| `--surface-2` | `#17243D` |
| `--ink` | `#F5F7FC` |
| `--muted` | `#AEB8CC` |
| `--accent` | `#A697F2` |
| `--accent-soft` | `#29264A` |
| `--line` | `#2A3853` |
| `--accent-hover` | `#B7ABF8` |

### Text-on-surface tokens

`--on-brand` (`#F5F7FC`) and `--on-accent` (`#FFFFFF`) do **not** invert between
themes, and that is the point. `--ink` inverts, so text set in `--ink` on a
`--brand` band vanished in dark mode. Any filled brand or accent surface must
pair with its `--on-*` token, never with `--ink` or a literal `white`.

### Typography

- Latin: **Inter**, self-hosted through `next/font`, 400–600.
- Arabic: **IBM Plex Sans Arabic**, self-hosted, 400–600.
- `html[dir="rtl"] body` leads with the Arabic face so Arabic never falls back
  to a Latin font's coverage.
- Arabic body line-height is raised to 1.95 (Latin 1.7) and display tracking is
  reset to 0 — negative tracking damages Arabic letter joins.
- Hero: `clamp(3.4rem, 8vw, 9.5rem)`, tight tracking, 0.9–0.98 line height in
  Latin; 1.35 line height and no negative tracking in Arabic.
- Utility labels: 11–13px, uppercase and widely tracked in English only.

### Spacing and Layout

- Page gutters: `clamp(1rem, 3vw, 3rem)`.
- Max content width: 1600px; editorial copy width: 16–28 characters for display text.
- Hairline borders instead of shadows.
- Radius hierarchy: 0 for structural regions, 8px for media, full pill only for compact controls. Avoid shadow-heavy and over-rounded UI; hierarchy comes from borders, spacing, typography and subtle colour change.
- Touch targets are at least 44x44px, and safe-area insets are respected on the fixed bottom navigation.
- Verified breakpoints: 320, 360, 390, 430, 768, 1024, 1440. No horizontal overflow at any of them.
- Sections use 96–180px vertical rhythm on desktop and 72–112px on mobile.

## Components

- **Global header:** wordmark, desktop links, locale switch, theme switch, magnetic contact button, compact mobile sheet.
- **Page transition:** color wipe with clipped route title; reduced-motion users see a short fade.
- **Hero stage:** editorial headline, orbit/field visual, scroll cue, and concise CTA.
- **Project reel:** asymmetric media panels, index labels, metadata, scale/parallax reveal.
- **Service index:** numbered rows with expanding capability detail and pointer/keyboard parity.
- **Client rail:** typographic marquees that pause for reduced motion.
- **Team portraits:** editorial crops, role reveal, optional biography page.
- **Insights index:** high-density list with date/category/reading time, supported by featured editorial cards.
- **Contact form:** progressive, accessible form with budget and service selectors.
- **Dashboard shell:** WordPress breadth with modern density—rail navigation, command search, content tables, status filters, editor forms, media library, SEO panel, analytics cards, and settings.

## Page Patterns

- `/[locale]`: cinematic home overview.
- `/[locale]/work` and `/[locale]/work/[slug]`: filterable portfolio plus story-driven case studies.
- `/[locale]/services` and `/[locale]/services/[slug]`: service index and detail pages.
- `/[locale]/studio`: team, principles, clients, and proof.
- `/[locale]/insights` and `/[locale]/insights/[slug]`: blog index and articles.
- `/[locale]/contact`: qualification form and direct channels.
- `/dashboard/*`: authenticated CMS workspace (demo shell in this foundation).

## Motion Rules

- GSAP context-scoped animations only; clean up on unmount.
- Animate transforms, opacity, clip-path, and CSS variables; avoid layout-thrashing properties.
- ScrollTrigger scenes must use `prefers-reduced-motion` fallbacks.
- Typical durations: 0.6–1.2s; route wipe: 0.7s; stagger: 0.04–0.08s.
- Motion should communicate hierarchy: reveal the next reading target, connect media to metadata, and make navigation changes spatially clear.

## Content Style

- Short, specific, confident statements.
- Explain business value before deliverables.
- Avoid invented awards, global-scale claims, and recognizable client endorsements.
- Demo client names and outcomes are explicitly fictional until replaced in the dashboard.

## Agent Build Instructions

1. Preserve semantic tokens and directional CSS; never fork the whole UI for Arabic.
2. Use server components for page/content rendering and client islands for motion, filters, forms, and dashboard interactions.
3. Keep all public content shaped by typed entities so a database-backed repository can replace demo data without changing pages.
4. Every page needs localized metadata, canonical/hreflang output, one H1, and JSON-LD where relevant.
5. Test 320, 768, 1024, and 1440px in both directions and both themes.
6. Never copy source-site assets, logos, prose, or unique compositions.

## Rerun Inputs

```yaml
workflow: firecrawl-website-design-clone
source_urls:
  - https://temisbranding.com/
  - https://noomoagency.com/
target_stack: Next.js, React, Tailwind CSS, shadcn/ui, GSAP
output: DESIGN.md
```

