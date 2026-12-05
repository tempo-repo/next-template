---
name: env-seo-app-shell
description: Working on src/env (zod gate), Constants, SEOBuilder metadata and Open Graph, app/layout.tsx, providers, next-themes wiring, or globals.scss. Load before adding an environment variable, changing metadata/SEO, or touching src/app/.
---

# Env, SEO & app shell

## Environment variables

Access is **only** through `src/env`. `src/env/index.ts` runs `envSchema.parse(...)` at import
time, so a missing or malformed var crashes the build/startup with a zod error rather than a
runtime `undefined`. Never read `process.env` elsewhere (exception: `src/env/index.ts` itself, and
`src/scripts/**`, which run outside the app).

Adding one variable means touching all of these, in order:

1. `src/env/schema.ts` — zod shape (`z.url()`, `z.enum([...])`, etc.).
2. `src/env/index.ts` — pass the matching `process.env.X` into `.parse()`.
3. `.env.example` — placeholder in the file's existing style: `NAME="YOUR_NAME"` plus a `#` comment
   explaining it. `.env` itself is gitignored (`*.env*` with `!*.env.example`).
4. `__tests__/unit/utils/env.test.ts` — parse assertion + invalid-input case.
5. `configs/vitest.config.ts` → `test.env` if the value must exist during tests.
6. `.github/workflows/ci.yml` — CI only appends `NEXT_PUBLIC_CANONICAL_URL` before `yarn build`;
   a new required var will break CI until added there.
7. `Dockerfile` / `docker-compose.yml` — build-time vars are **baked into the image**; see the
   `toolchain-ci-docker` skill.

Only `NEXT_PUBLIC_*` reaches the browser. Server-only vars must not use that prefix.

## Constants

`src/constants/index.ts` exports a single `export namespace Constants` holding all project-wide
values (`APP_NAME`, `APP_DEFAULT_TITLE`, `APP_TITLE_TEMPLATE`, `APP_DESCRIPTION`, `APP_THEME_KEY`,
`SHARED_OG_CONFIG`). Namespaces are allowed here — `@typescript-eslint/no-namespace` is off in
`eslint.config.mjs`, and this file self-references `Constants.APP_NAME` inside its own body.
Import as `import { Constants } from '@/constants'`. Shared types follow the same idiom in
`src/types/` (`OpenGraph` namespace). Asset paths inside the namespace use `@root/…` to reach
`public/` (see the two OG PNG imports).

## SEO / metadata

`src/utils/seo/seo-builder.ts` exposes `SEOBuilder`. Usage in a server component:

```ts
export async function generateMetadata(): Promise<Metadata> {
  return new SEOBuilder().openGraph({ overrideImages: false }).build();
}
```

- Methods mutate and return `this` (classic fluent, unlike `StoryBuilder`, which returns new
  instances — don't confuse the two).
- The class docblock mentions an async `create()` factory for header parsing; **that method does
  not exist**. `new SEOBuilder()` is what `src/app/layout.tsx` actually uses.
- `build()` emits `applicationName`, `title` (default + template from `Constants`), `metadataBase`
  (from `env.NEXT_PUBLIC_CANONICAL_URL`), `description`, `appleWebApp`, `formatDetection.telephone:
  false`, `openGraph`, `twitter`.
- `openGraph({ overrideImages, title, description, images })` merges
  `Constants.SHARED_OG_CONFIG`; `overrideImages: true` drops the defaults. `images` typing is
  deliberately loose (`Extract<OpenGraph.Config, Array<any>>`) and currently wrong-ish — leave it.
- Per-route metadata goes in that route's `generateMetadata`, never by editing `build()`.

## App shell & providers

`src/app/layout.tsx`: imports `./globals.scss`, calls `generateMetadata`, renders
`<html lang='en' suppressHydrationWarning>` → `<body><GlobalProviders>`. Keep
`suppressHydrationWarning` — `next-themes` writes the class client-side and it prevents mismatch
errors.

`src/app/providers/index.tsx` composes, in order:
`ThemeProvider(attribute='class', storageKey=Constants.APP_THEME_KEY, enableSystem)` →
`RQProvider` → children. `RQProvider.tsx` is `'use client'` and creates the `QueryClient` inside a
`useState` initializer (so it isn't recreated on re-render) with
`defaultOptions.queries.refetchOnWindowFocus: false`, plus `ReactQueryDevtools`.

New global providers wrap `children` inside `GlobalProviders`; per-feature providers should stay
local to a route segment. Data fetching has **no established layer yet** — axios and React Query are
installed but unused. Do not invent `src/api` / `src/hooks` structure; ask the maintainer.

## Theming — read before touching styles

`src/app/globals.scss` is the design-system stub: `@import "tailwindcss"`, a `:root { font-size:
16px }` base, an `@theme` block with exactly `--color-primary-bg` / `--color-primary-font`, and a
dark override under `@layer theme { html.dark { ... } }`, then `body { @apply bg-primary-bg
text-primary-font }`.

- **The maintainer rewrites this by hand as downstream projects take shape. Never edit the token
  layer without explicit permission** — no new tokens, no renames, no restructuring, not even to
  fix an obvious gap.
- Tailwind is the theming ideology; `*.module.scss` (`Alignment.module.scss`,
  `ZStack.module.scss`, `ExampleView.module.scss`) is **legacy back-compat** — keep it working,
  never delete or migrate it unprompted.
- Consuming existing tokens (`text-primary-font`, `bg-primary-bg`, see `Field.tsx` nullstyles) is
  allowed; defining new ones is not.
- `.storybook/preview.ts` imports `globals.scss` under `// @ts-expect-error Wrong config`, and
  Storybook has **no decorator wrapping `GlobalProviders`** — so theme switching cannot work in
  stories today. Documented limitation; do not "fix" either file without asking.

## Before finishing

`yarn lint --max-warnings=0` → `npx tsc -p tsconfig.build.json --noEmit` → `yarn vitest run`. If you
changed `src/env/**` or `next.config.ts`, also `yarn build` with a valid `.env`, because the zod
parse only fails at build time.
