# CloudHub frontend

CloudHub's frontend is a React, TypeScript, Vite, and Tailwind CSS application. Shared UI primitives are installed from shadcn/ui into the monorepo's `packages/ui` workspace package.

## Development

Run commands from the repository root:

```powershell
pnpm --filter frontend dev
pnpm --filter frontend lint
pnpm --filter frontend test
pnpm --filter frontend build
```

The Vite development server proxies `/api` requests to `http://localhost:8080`.

## Structure

Route definitions and guards live in `src/app/router`. Login, Dashboard and Explorer have individual entries in `src/app/pages`. Dashboard and Explorer are loaded on demand.

Use the `@/` alias for application source. Import features from `@/features/<name>` through their named public exports. Within a feature, import the implementing file directly. Feature types live in `types/`, while shared API types come from `@cloudhub/contracts`. Keep shared components, hooks, integrations and pure utilities under `shared/components`, `shared/hooks`, `shared/lib` and `shared/utils`. Workspace UI primitives live in `@cloudhub/ui`.

## Architecture checks

Run `pnpm lint` for React Hooks and render-only TSX rules. Production TSX can read props, call local custom hooks, translate labels and map items to JSX. Define event handlers, effects, requests and transformations in TypeScript modules. A lint failure identifies the file and expression to move.

Run `pnpm check:architecture` to inspect production TypeScript imports, dynamic imports and re-exports under `src/`. Diagnostics show the importing path and its target, or the runtime cycle. Type-only references still respect feature boundaries. Fixtures exercise passing and failing imports and components.

Run `pnpm check:bundle` to build in memory, report emitted JavaScript sizes, verify Dashboard and Explorer have separate lazy chunks outside the startup graph and confirm an unused export added to the accounts barrel is removed.

## State ownership

TanStack Query owns remote account, quota and file data. The accounts feature uses Zustand for the selected account shared between Dashboard and Explorer. It restores the existing plain-text preference at startup. Explorer falls back to the first connected account when the saved account disappears and keeps the preference while the list is loading or empty. Session credentials stay in auth. Keep transient UI state in local hooks.

## UI components and styling

Use the shadcn/ui CLI to add primitives to the shared package:

```powershell
pnpm dlx shadcn@latest add button -c packages/ui
```

Use Tailwind utilities for application styling. `src/index.css` imports Tailwind and the shared stylesheet at `packages/ui/src/styles.css`. The shared stylesheet defines the light and dark palettes, registers the shared UI components as a Tailwind source, and loads the bundled Google Sans Flex font. Use semantic utilities such as `bg-card` and `text-muted-foreground` for both themes.

## Localization

The locale is selected from the browser on first visit, can be switched from the application header, and is persisted in local storage. Add translations to both locale files following the [translation guide](../../packages/i18n/README.md).
