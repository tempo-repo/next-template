# QWEN.md — next-template

Next.js 16 App Router **template** repo. Yarn 1 (`packageManager: yarn@1.22.22`), React 19.2.7,
TypeScript 6 `strict`, Tailwind v4, Vitest 4, Storybook 10, ESLint 9 flat config.
This repo is cloned by other people as their starting point, so the conventions below are
inherited by downstream projects — treat them as normative, not descriptive.

## Commands

| Purpose | Command |
| --- | --- |
| Lint | `yarn lint --max-warnings=0` |
| Typecheck | `npx tsc -p tsconfig.build.json --noEmit` (**not** the root config — see below) |
| Tests, one-shot | `yarn vitest run` |
| One test file | `yarn vitest run __tests__/unit/components/For.test.tsx` |
| Coverage | `yarn vitest run --coverage` |
| Build | `yarn build` (requires `NEXT_PUBLIC_CANONICAL_URL` resolvable in `.env`) |
| Storybook | `yarn storybook` · `yarn build-storybook` |
| Custom scripts | `yarn script:run <name>` → runs `src/scripts/<name>.script.ts` |
| Dev server | `yarn dev` — long-running, ask before starting |

`yarn vitest` with no `run` is **watch mode** and never exits. There is no `typecheck` or
`format` script; Prettier runs implicitly via `lint-staged` on commit.

## Hard rules

1. **Design system is the maintainer's.** The token layer (`@theme` block and everything else
   in `src/app/globals.scss`) is a deliberate stub that is rewritten by hand as downstream
   projects take shape. Never add, rename, or restructure design tokens — ask first, every time,
   even for an obviously missing one. See *Design system* below.
2. **Tailwind is the theming ideology. SCSS is legacy back-compat only.** Do not delete or
   "migrate" existing `*.module.scss` files, and do not add new ones unless the maintainer agrees.
3. **Never commit, push, amend, rebase, or switch branches.** The maintainer does git himself.
   Never bypass hooks (`--no-verify`).
4. **No raw `process.env` outside `src/env`.** Read config through the zod-parsed default export.
5. **Tests live only in `__tests__/`** — enforced by `configs/eslint/test-files-placement.mjs`.
   A `*.test.ts(x)` file next to its source fails lint.
6. **Server components by default.** `'use client'` goes on the smallest leaf that needs state,
   effects, or handlers — never on a page or layout to "make it work".
7. **`reactCompiler: true`** — do not add `useMemo`/`useCallback`/`React.memo` for performance.
8. **Always `import type` for type-only imports** (`@typescript-eslint/consistent-type-imports: error`).
9. **New sizing/spacing values require approval.** Because tokens are a stub, propose each new
   literal value instead of inventing one.

## Path aliases (`tsconfig.json`)

| Alias | Target | Note |
| --- | --- | --- |
| `@/*` | `src/*` | default for everything |
| `@ui/kit` | `src/components/ui-kit/index.ts` | **barrel only** — no deep imports into ui-kit |
| `@root/*` | repo root | used for `public/` assets (e.g. OG images) |
| `@test/*` | `__tests__/*` | declared, currently unused |
| `@scripts/*` | `src/scripts/*` | imports script internals |

## Layout

`src/app/` router shell (layout + providers) · `src/components/ui-kit/` primitives ·
`src/components/layout/` layout primitives · `src/components/ui/` composed views ·
`src/utils/` `SEOBuilder` + `StoryBuilder` · `src/constants/` + `src/types/` namespaces ·
`src/env/` zod gate · `src/scripts/` tsx maintenance scripts · `configs/` ESLint extras, Vitest,
lint-staged · `__tests__/` all tests.

## Skills — load one before working in its area

| When doing… | Load skill |
| --- | --- |
| Creating/editing a component, props, cva variants, or stories | `component-authoring` |
| Writing or changing tests, mocks, coverage | `testing-conventions` |
| Env vars, `Constants`, metadata/SEO, providers, theming wiring | `env-seo-app-shell` |
| CI, Docker, compose, scripts runner, Node matrix, pre-commit | `toolchain-ci-docker` |

## Design system

Current reality — report it, don't "fix" it: `@theme` has exactly two tokens
(`--color-primary-bg`, `--color-primary-font`), dark mode overrides them under `html.dark`
(`next-themes`, `attribute='class'`), and there is no spacing, radius, or type ramp — components
carry literals (`gap-[0.8rem]`, icon size `16`, `maxSize='500px'`) and `Field.tsx` still has an
empty styled-class slot. **Adding a variant, state, or color to a component counts as a
design-system change → ask first.** Details in the `env-seo-app-shell` skill.

## Verification gate

Before claiming a change works: `yarn lint --max-warnings=0` → `npx tsc -p tsconfig.build.json
--noEmit` → `yarn vitest run` for the affected area. Add `yarn build` (and `yarn build-storybook`)
when the change touches `next.config.ts`, `tsconfig*`, `src/app/**`, `src/env/**`, or
PostCSS/Tailwind setup. Report failing output verbatim; never imply a green run you did not execute.

**Do not run `npx tsc -p tsconfig.json --noEmit`.** It dies with a V8 heap OOM (exit 134) even at
`--max-old-space-size=8192`, because the root `include` covers `**/*.stories.tsx` and checking the
`StoryBuilder`/`Meta` generics exhausts the compiler. Verified: excluding story files makes it exit
0; excluding only `src/stories/**` does not. Consequence — no command currently typechecks
`__tests__/**`, and stories are excluded from `yarn build` too. Do not add a `typecheck` script or a
new tsconfig to work around this without asking; report untyped surfaces instead.

## Known debt — do not imitate, do not clean up unprompted

- `.prettierrc.json` sorts `~/`, `@app/`, `@public/` imports, but **none of those aliases exist**
  in `tsconfig.json`. Never adopt them.
- `src/stories/**` is untouched create-next-app boilerplate, eslint-ignored and coverage-excluded.
  Real stories live beside their components.
- Folder naming is mostly PascalCase-per-component, with `stacks/z-stack/` and a `stacks/VStack/`
  that also holds `HStack` as legacy exceptions. Leave them alone; new components use PascalCase.
- Mixed declaration styles (`export function Button` vs `export const ExampleView: FC`). New code
  uses `export function`.
- Mixed story titles (`Example/View`, `Containers/Limited container`) and one snake_case story
  export (`Preserving_space`). New stories use tiered titles and PascalCase exports.
- Storybook has no decorator wrapping `GlobalProviders`, so `useTheme`-dependent stories cannot
  toggle theme there; `.storybook/preview.ts` imports `globals.scss` under
  `// @ts-expect-error Wrong config`. Documented limitation — do not "correct" the comment.
- `src/scripts/impl/logger.ts` imports `ansi-colors`, which is **undeclared** in `package.json`
  and only present as a hoisted transitive dep of `xenopomp-essentials`. Fragile; do not rely on
  it in new code without asking to declare it.
- `src/components/ui-kit/TODO.txt` lists components the maintainer plans (Accordion, Heading sizing,
  NumericInputField, Toggle). Treat as his backlog, not your task list.
- No data layer exists yet (axios + React Query are installed but unused). Do not invent
  `src/api`/`src/hooks` structure — ask; the maintainer will decide the shape later.
