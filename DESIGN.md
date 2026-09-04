# DESIGN.md: Bilingual Creative Agency Platform

## Sources

- Service/content reference: https://temisbranding.com/
- Motion/UI reference: https://noomoagency.com/
- Capture date: 2026-09-04
- Evidence: live browser DOM inspection, computed typography/color inspection, full-page visual captures, and web crawl text.

The captures were used for analysis only and are not redistributed. No third-party logo, copy, image, or trademark is part of this project.

## Design Summary

Build an original editorial agency experience with calm confidence. Pages should feel like directed scenes rather than stacked marketing blocks: oversized statements, tight navigation, purposeful empty space, kinetic project media, and strong transitions. The public site combines this experiential layer with a clear service, portfolio, team, client, insight, and contact architecture.

The visual identity is **Nawa Studio** (working name): warm mineral neutrals, electric coral, ink black, and cool periwinkle. English is LTR and Arabic is RTL. Both directions must feel composed rather than mirrored as an afterthought.

## Observed Reference Signals

### Temis

- White editorial canvas, near-black typography, small orange accent.
- Business-first page order: positioning, client proof, services, work, recognition, metrics, team, testimonials, FAQ, contact.
- Large but approachable headings and clear conversion actions.

### Noomo

- Pale periwinkle scene background with black neo-grotesk/display type.
- Full-viewport presentation, minimal global navigation, very large narrative copy.
- Motion-led storytelling and project/recognition lists that behave more like an exhibition than a conventional card grid.
- Motion is structural: reveals, masking, scroll progress, media scaling, and route transitions.

## Design Tokens

### Colors

- `canvas`: `#F3F0E8` warm mineral
- `ink`: `#121116` near black
- `mist`: `#D8E0F2` cool periwinkle
- `signal`: `#FF5A36` electric coral
- `acid`: `#D7F45B` selective highlight
- `line`: color-mix of ink at 16%
- Dark mode swaps canvas/ink while muting image luminance slightly.

### Typography

- Display: Geist Sans / Arabic fallback `Noto Sans Arabic`, 400–600.
- Body: Geist Sans / `Noto Sans Arabic`, 400–500.
- Hero range: `clamp(3.4rem, 8vw, 9.5rem)`, tight tracking and 0.9–0.98 line height.
- Section display: `clamp(2.5rem, 5.5vw, 6.5rem)`.
- Utility labels: 11–13px, uppercase in English, normal casing in Arabic, generous tracking only in LTR.

### Spacing and Layout

- Page gutters: `clamp(1rem, 3vw, 3rem)`.
- Max content width: 1600px; editorial copy width: 16–28 characters for display text.
- Hairline borders instead of shadows.
- Radius hierarchy: 0 for structural regions, 12px for media, full pill only for compact controls.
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

