# ADR 0003: Unified Obsidian Design Tokens & WCAG 2.2 AA Contrast

- **Status:** Accepted
- **Scope:** `src/App.css`, `src/components/LiveTerminal.css`, `src/components/ui/`

## Context

`src/App.css` accumulated duplicate `--ox-*` and `--bg-*` custom properties, low-contrast muted foreground text (`#707a8f`), and emoji icons in error banners and `<link rel="icon">`.

## Decision

1. Consolidate `:root` onto one canonical CSS variable token set and raise `--text-muted` (`#919db3`) and `--text-secondary` (`#a8b2c6`) to achieve `>= 5.3:1` WCAG 2.2 AA contrast on dark surfaces.
2. Replace emoji UI/favicon glyphs with vector SVG and crisp typography, and enforce `@media (prefers-reduced-motion: reduce)` across all animations including `.terminal-line` and `.skeleton-box`.
3. Provide reusable UI primitives (`Skeleton`, `StatTile`, `Badge`, `Toast`, `Breadcrumbs`).

## Consequences

- Automated `@axe-core/playwright` verification confirms zero serious or critical contrast/a11y violations across routes and viewports.
