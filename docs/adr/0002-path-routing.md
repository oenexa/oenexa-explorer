# ADR 0002: Zero-Dependency History API Path Routing

- **Status:** Accepted
- **Scope:** `src/utils/navigation.ts`, `src/App.tsx`, `src/components/ui/Breadcrumbs.tsx`, `nginx.conf`

## Context

Prior `?tab=&q=` query parameters fragmented SEO indexing, analytics, and shareable links for blocks, transactions, and addresses. Adding an external router dependency increases bundle size and maintenance surface.

## Decision

1. Implement clean zero-dependency History API path routing in `src/utils/navigation.ts` supporting `/`, `/blocks`, `/blocks/:height`, `/tx/:hash`, `/address/:addr`, `/search/:q`, `/validators`, `/wallet`, `/shielded`, `/reserves`, `/developers`, `/network`, `/security`, `/rpc-console`, plus `/explorer/` subpath prefix compatibility.
2. Automatically redirect legacy `?tab=&q=` bookmarks via `history.replaceState` on mount so shared links never break.
3. Pair path routes with accessible `<Breadcrumbs>`, per-route `document.title` and `<meta name="description">`, and updated `public/sitemap.xml`.

## Consequences

- Clean URLs with zero added router dependencies and `34%+` smaller initial JS chunk via `React.lazy`.
