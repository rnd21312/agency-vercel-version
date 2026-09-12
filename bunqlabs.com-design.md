---
version: alpha
name: Bunq Labs Dark
description: A stark, minimalist dark system with editorial typography and restrained chrome.
colors:
  primary: "#FFFFFF"
  secondary: "#E6E6E6"
  tertiary: "#374151"
  neutral: "#000000"
  surface: "#000000"
  on-surface: "#E6E6E6"
  accent: "#0000EE"
  border-subtle: "#FFFFFF1A"
  border-strong: "#FFFFFF40"
  error: "#EF4444"
typography:
  headline-display:
    fontFamily: Inter Tight
    fontSize: 45px
    fontWeight: 700
    lineHeight: 54px
    letterSpacing: 0px
  headline-lg:
    fontFamily: Larken
    fontSize: 35px
    fontWeight: 300
    lineHeight: 47.04px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter Tight
    fontSize: 27px
    fontWeight: 300
    lineHeight: 32px
    letterSpacing: 0px
  headline-sm:
    fontFamily: Inter Tight
    fontSize: 21px
    fontWeight: 300
    lineHeight: 25px
    letterSpacing: 0px
  body-lg:
    fontFamily: JetBrains Mono
    fontSize: 19.6267px
    fontWeight: 400
    lineHeight: 27.2px
    letterSpacing: 0px
  body-md:
    fontFamily: JetBrains Mono
    fontSize: 16px
    fontWeight: 300
    lineHeight: 27.2px
    letterSpacing: 0px
  body-sm:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: 300
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: Inter Tight
    fontSize: 19.6267px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: 0px
  label-md:
    fontFamily: Inter Tight
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: 0px
  label-sm:
    fontFamily: Inter Tight
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: 0.08em
  code-md:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0px
  code-sm:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0px
rounded:
  none: 0px
  sm: 4px
  md: 8px
  lg: 999px
  xl: 9999px
  full: 9999px
spacing:
  xs: 6px
  sm: 14px
  md: 16px
  lg: 26px
  xl: 40px
  page: 154px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.lg}"
    padding: "11.7333px 14.9333px"
    height: "60px"
    width: "85px"
  button-secondary:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.lg}"
    padding: "11.7333px 14.9333px"
    height: "60px"
    width: "85px"
  button-link:
    backgroundColor: "transparent"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.none}"
    padding: "0px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: "16px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: "16px"
  chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: "6px 10px"
---

# Bunq Labs Dark

## Overview

Bunq Labs feels extremely minimal, confident, and experimental, with a near-black canvas and a single bright white mark taking center stage. The tone is editorial and restrained rather than decorative, aimed at a design-forward audience that appreciates precision and negative space. Interaction should feel light, quiet, and deliberate, with very little visual noise.

## Colors

- **Primary (#FFFFFF):** Pure white used for the strongest foreground elements, including the logo mark, prominent buttons, and the highest-contrast interactive surfaces.
- **Secondary (#E6E6E6):** A soft off-white used for general text and secondary foreground content on the dark background.
- **Tertiary (#374151):** A muted charcoal used for borders and structural definition, especially on cards where a subtle frame is needed.
- **Neutral (#000000):** The foundational black used as the ambient background and the base surface tone.
- **Surface (#000000):** A same-tone surface color that keeps cards, panels, and the page background unified and nearly seamless.
- **On-surface (#E6E6E6):** The default readable text color on dark surfaces, supporting the system’s low-noise contrast model.
- **Accent (#0000EE):** A classic electric blue reserved for links or emphasis, adding a small but familiar interactive signal.
- **Border-subtle (#FFFFFF1A):** A whisper-thin white border for delicate separation, suitable for interactive outlines.
- **Border-strong (#FFFFFF40):** A more visible border treatment for secondary elements and clearer segmentation.
- **Error (#EF4444):** A conventional alert red kept available for destructive or invalid states, though it should remain sparse.

## Typography

The system combines three voices: Inter Tight for compact modern UI text, Larken for the editorial headline accent, and JetBrains Mono for body copy and functional text. Headings lean light in the larger display sizes, which creates a refined contrast against the bold logo and button treatments. Body text is intentionally monospaced, giving the interface a technical, coded, lab-like character.

Uppercase styling is not dominant, but labels and utility text should favor tight spacing and controlled rhythm when used. The strongest hierarchy comes from size and font pairing rather than heavy color variation. Keep letter spacing neutral for most text, with only small tracking adjustments for compact labels when needed.

## Layout

The layout is centered and highly spacious, with a strong reliance on empty black field around a single focal object. Spacing scales are broad and simple, using small internal paddings but large outer margins to preserve the cinematic feel. The page should remain fluid, but content blocks should stay visually restrained and avoid wide multi-column density unless absolutely necessary.

Section and card padding should remain modest, such as 16px internal spacing, while vertical separation can expand dramatically using the `xl` and `page` spacing tokens. The overall rhythm is calm and measured: small increments inside components, large breathing room outside them.

## Elevation & Depth

Depth is intentionally flat. The UI does not depend on shadows, gradients, or layered elevation to establish hierarchy; instead, contrast, thin borders, and lots of negative space do the work. When separation is needed, use the subtle border colors rather than shadow-heavy treatments.

The one exception is conceptual depth around the centered logo treatment, which is created through a thin circular outline and isolation on the page rather than a raised surface.

## Shapes

The shape language is soft but disciplined. Buttons use large pill radii, while cards stay more grounded with an 8px corner radius. This contrast gives interactive elements a friendly, modern silhouette without disrupting the minimal atmosphere.

Overall, the system favors rounded containment over sharp edges, but it stops short of playful bubble design. Use full rounding only for chips, pills, and highly compact affordances.

## Components

### Buttons

Primary buttons should be bright and prominent, with white backgrounds, thin translucent borders, and pill-shaped corners. Because the source treatment uses a white button with white text in the sample data, practical implementations should preserve the visual hierarchy by ensuring the label remains readable against the chosen fill and by keeping the button’s light, high-contrast feel. Use `button-primary` for the main call to action, and keep sizing compact but touch-friendly at about 60px tall.

Secondary buttons should feel more understated, typically on the black surface with white text and a slightly stronger border. Use `button-secondary` for secondary actions that still need presence but should not compete with the primary action. Link-style buttons should be text-only, underlined, and borderless, using `button-link`.

### Cards

Cards are extremely restrained: black or near-black background, 1px border, 8px radius, and 16px padding. They should not cast shadows or float above the page; their separation comes from framing and spacing. Use them to group content without breaking the overall flatness.

### Inputs

Inputs should follow the same structural language as cards, with subtle borders, dark fills, and soft rounding. Keep typography monospaced and legible, and avoid heavy focus chrome; focus should be indicated through border or text color changes rather than glow. Inputs should feel technical and calm.

### Chips

Chips should be compact, pill-shaped, and low-contrast, with generous horizontal curvature and minimal padding. Use them for tags, status labels, or metadata, keeping them visually quiet so they do not interfere with the large empty areas around them.

### Lists and Utility Text

Lists should use ample vertical spacing and simple alignment. Utility text, counters, and microcopy should stay small, monochrome, and monospaced to match the system’s lab-like personality. Avoid ornamental dividers unless they are absolutely necessary.

## Do's and Don'ts

- Do preserve the deep black background and let white or off-white content do the visual work.
- Do keep typography hierarchy subtle and dependent on font pairing, size, and weight.
- Do use thin borders and spacing instead of shadows for separation.
- Do keep components compact, rounded, and minimal, especially buttons and cards.
- Don't introduce bright multi-color palettes or decorative gradients.
- Don't add heavy elevation, glow, or soft shadow effects.
- Don't crowd the canvas with dense layouts or unnecessary panels.
- Don't replace the monospaced body feel with a more generic sans-serif body face.
