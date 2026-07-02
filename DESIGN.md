---
name: AirSolutions App
description: Mobile-first operations UI for air-conditioning service teams.
colors:
  brand-blue: "#1553a0"
  support-blue: "#5a9fd6"
  app-background: "#f3f7fb"
  surface-white: "#ffffff"
  surface-soft: "#f8fafc"
  text-strong: "#0f172a"
  text-muted: "#5b6b82"
  border-soft: "#cbd5e1"
  success-blue: "#5a9fd6"
  warning-amber: "#f59e0b"
  danger-rose: "#e11d48"
typography:
  display:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.3
  title:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.16em"
rounded:
  sm: "1rem"
  md: "1.25rem"
  lg: "1.75rem"
  xl: "2rem"
  pill: "999px"
spacing:
  xs: "0.5rem"
  sm: "0.75rem"
  md: "1rem"
  lg: "1.25rem"
  xl: "1.5rem"
  xxl: "2rem"
components:
  card-surface:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.text-strong}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
  panel-soft:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.text-strong}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
  chip-filter:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.text-muted}"
    rounded: "{rounded.pill}"
    padding: "0.55rem 0.95rem"
  button-primary:
    backgroundColor: "{colors.brand-blue}"
    textColor: "{colors.surface-white}"
    rounded: "{rounded.sm}"
    padding: "0.75rem 1rem"
  input-field:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.text-strong}"
    rounded: "{rounded.sm}"
    padding: "0.75rem 1rem"
---

# Design System: AirSolutions App

## Overview

**Creative North Star: "The Pocket Dispatch Console"**

This system is a mobile operations surface first and a dashboard second. It should feel like a trustworthy field tool: calm enough for daily use, structured enough for coordination, and polished enough to signal control without drifting into spectacle. The visual language is light, clean, and highly legible, with one disciplined blue accent carrying the brand and the primary actions.

The system rejects three failure modes outright: generic SaaS template UI, visually overloaded admin screens, and marketing-page theatrics. AirSolutions should never feel like a cloned dashboard kit, never rely on decorative effects to create importance, and never trade operational clarity for presentation drama. Familiarity is a feature here, but it must be earned familiarity with better spacing, stronger hierarchy, and better mobile ergonomics than the default template.

**Key Characteristics:**
- Large, touch-friendly radii and controls.
- Soft white surfaces over a cool operational background.
- One disciplined blue accent for action, identity, and active state.
- Quiet shadows used sparingly for lift, not as decoration.
- Dense-enough information presentation without visual noise.

## Colors

The palette is restrained and operational: cool neutrals carry the workload, and the brand blue earns attention by being used purposefully rather than everywhere.

### Primary
- **Dispatch Blue** (`#1553a0`): The dominant action color. Use it for primary buttons, active chips, key headers, and moments where the user must understand the current primary path immediately.

### Secondary
- **Service Sky** (`#5a9fd6`): The supportive accent. Use it for completed states, secondary highlights, and softer emphasis where the primary blue would be too heavy.

### Neutral
- **Operations Canvas** (`#f3f7fb`): The app-level background. It keeps the interface bright without feeling stark white.
- **Paper Surface** (`#ffffff`): The default card and form surface. It is the clean working plane for content and actions.
- **Soft Panel** (`#f8fafc`): The secondary layer for grouped controls, technician metadata, and embedded utility zones.
- **Ink Slate** (`#0f172a`): The strongest text color. Use it for headings, service names, and any content that carries decision weight.
- **Muted Steel** (`#5b6b82`): Secondary copy, helper text, and eyebrow-style supporting labels.
- **Quiet Border** (`#cbd5e1`): Default strokes, control outlines, and low-contrast separators.

### Named Rules
**The One Accent Rule.** `#1553a0` is not decoration. It is reserved for primary action, current state, and brand-bearing moments. If everything is blue, nothing is important.

**The Cool Surface Rule.** Backgrounds stay in the cool neutral family. Do not introduce beige, cream, or warm paper tones to fake polish; that immediately breaks the product posture.

## Typography

**Display Font:** Geist (with `ui-sans-serif, system-ui, sans-serif` fallback)
**Body Font:** Geist (with `ui-sans-serif, system-ui, sans-serif` fallback)
**Label/Mono Font:** Geist Mono is available for utility use, but the primary UI system is Geist Sans.

**Character:** This is a single-family product UI. Typography should feel direct, familiar, and technically clean. The app earns trust through consistency, not through decorative pairings or expressive display type.

### Hierarchy
- **Display** (`700`, `1.875rem`, `1.15`): Reserved for page-entry moments such as login headlines and any rare top-level entry screens.
- **Headline** (`600`, `1.125rem`, `1.3`): Section-level headings inside the authenticated app: agenda blocks, cards, and major panels.
- **Title** (`600`, `1rem`, `1.35`): Service names, technician names, and compact sub-surface titles.
- **Body** (`400`, `0.875rem`, `1.5`): Default working copy, helper text, and most operational description text.
- **Label** (`700`, `0.75rem`, `0.16em` letter-spacing): Eyebrows, uppercase micro-labels, and compact UI metadata where structure matters more than prose rhythm.

### Named Rules
**The No Display-Theatrics Rule.** Product labels, chips, buttons, and data views stay in the product scale. No oversized fluid hero logic inside the app shell.

**The Eyebrow Is a Signal Rule.** Uppercase tracked labels are allowed only when they organize the interface. They are not decorative seasoning to sprinkle everywhere.

## Elevation

AirSolutions uses a light hybrid elevation model: mostly flat, softly layered, with low-contrast lift on high-value surfaces. Depth is created more by tonal separation and border clarity than by dramatic shadow stacks.

### Shadow Vocabulary
- **Resting Surface** (`box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06)`): Default lift for standard cards that should separate gently from the app background.
- **Prominent Surface** (`box-shadow: 0 10px 24px rgba(15, 23, 42, 0.08)`): Use for stronger moments like the next-job card or major modal-like surfaces that need more visual authority.
- **Active Chip Lift** (`box-shadow: 0 8px 18px rgba(21, 83, 160, 0.14)`): Reserved for selected chips and active filters so state can be felt as well as read.

### Named Rules
**The Flat-Until-Needed Rule.** Surfaces start quiet. Shadows appear only when they clarify importance, grouping, or active state.

## Components

### Buttons
- **Shape:** Softly rounded, touch-first edges (`1rem` for standard actions, with pill or circular forms only for specialized icon buttons).
- **Primary:** Filled with Dispatch Blue (`#1553a0`) and white text on mobile-friendly padding. Primary buttons should read as decisive and immediate, not flashy.
- **Hover / Focus:** State changes should be quick and functional. Focus must be visible through border or outline emphasis using the brand-blue family.
- **Secondary / Ghost / Tertiary:** Ghost buttons are acceptable for low-risk actions like logout, navigation, or inline editing, but they must preserve the same shape vocabulary as primary buttons.

### Chips
- **Style:** Rounded pills (`999px`) with white or tinted backgrounds, quiet borders, and semibold text.
- **State:** Active chips use blue-tinted fill plus subtle lift. Inactive chips stay restrained; do not saturate inactive filter controls.

### Cards / Containers
- **Corner Style:** Generous corners (`1.25rem`–`1.75rem`) are a signature of the system. Cards should feel comfortable in the hand, not rigid.
- **Background:** Cards are white or very light cool neutral. Strong cards may use a white-to-soft-slate gradient, but the effect must remain subtle.
- **Shadow Strategy:** Default cards use resting lift. Priority surfaces can use prominent lift, but the app should never feel stacked on stacked on stacked.
- **Border:** Borders are soft, cool, and explicit. Border clarity is part of the hierarchy system.
- **Internal Padding:** Comfortable mobile padding (`1rem`–`1.5rem`) is the default. Cramped cards are forbidden.

### Inputs / Fields
- **Style:** White fill, clear slate border, and soft rounded edges (`1rem`). Fields must look familiar, tappable, and reliable.
- **Focus:** Focus is signaled with a visible blue outline and border reinforcement, not with faint browser-default styling.
- **Error / Disabled:** Error states should remain readable and explicit. Disabled states should look intentionally inactive, not broken.

### Navigation
- **Style, typography, default/hover/active states, mobile treatment.** Navigation is compact, obvious, and mobile-led. The shared header uses a white elevated capsule with logo, greeting, and utility access. Notification and route-entry actions should stay visually aligned with the rest of the shell.

### Status Pills
- **Description.** Appointment statuses use semantic pill badges with consistent size and shape. The system allows color by status, but each badge must preserve legibility first: semibold text, soft border, rounded full shape, and no low-contrast tint-on-tint combinations.

## Do's and Don'ts

### Do:
- **Do** keep the app background in the cool operational family (`#f3f7fb`, `#f8fafc`, white) and let the blue system provide the identity.
- **Do** use generous radii (`1rem`–`2rem`) and comfortable padding for touch-first interaction.
- **Do** make important states legible through hierarchy first: placement, contrast, spacing, then color.
- **Do** keep primary actions visually consistent across login, agenda, forms, and detail screens.
- **Do** preserve strong focus treatment and readable helper text as part of the default product quality bar.

### Don't:
- **Don't** make the app feel like **generic SaaS template UI** with interchangeable cards, anonymous admin styling, or dashboard-kit sameness.
- **Don't** make it **visually overloaded** with heavy shadows, loud gradients, decorative motion, or too many simultaneous emphasis colors.
- **Don't** drift into **marketing-page behavior**: no hero theatrics, no presentation-first spacing, no landing-page composition logic inside the product shell.
- **Don't** use beige, cream, or fake-paper warm neutrals in place of the current cool operational surfaces.
- **Don't** saturate inactive states or treat the primary blue as a decorative wash across whole screens.
