# Design

Source of truth: `steward_well/css/stewardwellcapital.webflow.css` (`:root` tokens) and
`steward_well/style-guide.html`. The calculator pages add Tailwind (CDN) utilities on top; shared calculator
fixes live in `steward_well/css/calculators.css`.

## Color
| Role | Token | Value |
|---|---|---|
| Brand green | `--base-color-brand--brand-green` | `#168a53` |
| Dark green (footer, dark sections, icon discs) | `--base-color-brand--dark-green` | `#07341d` |
| Light green (fields, soft sections) | `--base-color-brand--light-green` | `#dfece6` |
| Neon green (hover border, accents on dark) | `--base-color-brand--neon-green` | `#57f2a9` |
| Page background | `--base-color-neutral--neutral-lightest` | `#f1f5f3` |
| Focus | `--base-color-system--focus-state` | `#2d62ff` |

Headings and primary buttons use the brand gradient: brand green to `#16418a` at 135deg.

## Type
General Sans (self-hosted in `steward_well/fonts`, weights 400/500/600).
- h1 6rem / 1.1 / -3px tracking; mobile 3.25rem.
- h2 3rem / 1.2; mobile adds -3px tracking (too tight below 48px, see `calculators.css`).
- h3 2rem; body 1rem / 1.5; large text 1.4rem; small 0.875rem.
- Form fields are 16px or larger on phones (iOS zooms the page below that).

## Layout
- Containers: 48rem / 64rem / 80rem. Side gutter 2.5rem desktop, 1rem on phones.
- Section padding: 3rem small, 8rem large.
- Calculator cards: white, 1.5rem radius. Fields: light-green fill, 0.75rem to 1rem radius, 48 to 58px tall.
- Tap targets are at least 44px.

## Components
- Buttons: `.button` (gradient), `.is-small`, `.is-large`, `.is-secondary`, `.is-text`.
- Custom dropdowns: a button plus a `ul` that opens by inline `max-height`.
- Tooltips: an info icon with a bubble; on phones the bubble spans the field instead of centring on the icon.

## Icons and images
Icons are SVG files in `steward_well/images` and Lottie files in `steward_well/documents`. Do not draw icons in code.
