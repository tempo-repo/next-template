---
name: testing-conventions
description: Writing or changing Vitest tests in this repo — the __tests__ placement rule enforced by ESLint, mirroring src/ under __tests__/unit/, testing-library cleanup, xenopomp-essentials injectMocks, matchMedia mocking, coverage exclusions, and the correct non-watch commands. Load before creating or editing any *.test.ts(x).
---

# Testing conventions

Config lives in `configs/vitest.config.ts` (not the repo root) — every Vitest call goes through
the `yarn vitest` script, which already passes `--config`.

## Placement is enforced, not a preference

`configs/eslint/test-files-placement.mjs` uses `check-file/folder-match-with-fex` to require every
`**/*.test.{ts,tsx}` to sit under `__tests__/**`. A test file beside its source is a lint error that
fails CI, not a style nit.

Taxonomy mirrors `src/` under `__tests__/unit/`:

```
__tests__/unit/components/<Name>.test.tsx
__tests__/unit/utils/<name>.test.ts
__tests__/unit/env/...        # add subfolders as src/ grows
```

One test file per source file, same base name. Existing:
`__tests__/unit/{components,utils}/`.

## Commands

| Need | Command |
| --- | --- |
| One-shot run | `yarn vitest run` |
| Single file | `yarn vitest run __tests__/unit/components/For.test.tsx` |
| Watch | `yarn vitest` (never use to verify completion — it blocks) |
| Coverage | `yarn vitest run --coverage` |

Environment is `jsdom`, and `NEXT_PUBLIC_CANONICAL_URL` is injected as `http://localhost:4444` —
assert against that value, don't stub it yourself unless testing the schema itself.

## What gets tested

Behavior-level tests for components are the norm here: render, then interact and assert on the DOM.
Pure "it renders without throwing" alone is not sufficient for a component with behavior.

- Query by `data-testid` with the kebab-case ids the component declares
  (`screen.getByTestId<HTMLButtonElement>('set-light-theme')` — see
  `__tests__/unit/components/ExampleView.test.tsx`). Prefer `getByTestId` over text/role selectors
  because these components are style-driven.
- Add `data-testid` to the component when a test needs a hook, as `LimitedContainer.test.tsx` and
  `Morphism.test.tsx` do.
- Import the subject through its barrel (`@/components/layout`, `@ui/kit`), not the file path —
  that also exercises the export surface.

## House patterns

- **No `setupFiles` exists**, so RTL cleanup is manual: call `cleanup()` in `afterEach` in every
  file that renders. (`ExampleView.test.tsx`, `For.test.tsx`.)
- **Shared per-component suite**: `__tests__/unit/components/Morphism.test.tsx` defines a local
  `testMorphableComponent(Comp, name, defaultTag, props)` helper and runs it across every `as`-capable
  component. When you add a morphable component, register it there rather than duplicating three
  tests in a new file.
- **Lifecycle helpers**: `injectMocks(fn, 'afterEach')` from `xenopomp-essentials/vitest` is used
  instead of raw `afterEach` when cleanup must run even without assertions. See
  `providers.test.tsx`, `logger.test.tsx`.
- **matchMedia**: `new MatchMediaMock()` from `vitest-matchmedia-mock`, cleared/destroyed in
  `afterEach` — required for anything touching `next-themes` system detection.
  Exemplar: `__tests__/unit/components/providers.test.tsx`.
- **Timers/env**: `vi.useFakeTimers()` + `vi.setSystemTime(new Date(...))` + `vi.stubEnv('TZ','UTC')`
  with `vi.useRealTimers()` in `afterEach`; `vi.unstubAllEnvs()` when stubbing env.
  Exemplars: `logger.test.tsx`, `env.test.ts`.
- **Spies on console**: `vi.spyOn(console, 'log')` and assert exact formatted output.
- Type-unsafe testing-library generics are papered over with
  `// @ts-expect-error TL to fix types` (`Morphism.test.tsx`). Keep the comment where it exists;
  don't add new ones without needing them.

## Coverage

Provider is `istanbul`; reporters `text, json, json-summary, html`; `include: ./src/**/*`.
Deliberately **excluded**, so there is no point writing tests for them:
`**/*.{stories,variants}.*`, `src/stories/*`, `**/{page,layout,route}.tsx`,
`**/{loading,error,not-found}.tsx`, `**/SB_Preview.tsx`, `./src/scripts/*.script.ts`,
`./src/scripts/impl/utils/write-package-json.ts`.

No threshold is configured. CI runs `yarn vitest run --coverage` and posts it with
`davelosert/vitest-coverage-report-action`; a coverage drop won't fail the job, but a failing test
will.

## Gotchas

- `story-builder.test.ts` imports `@/app/layout` and `@/app/page` as dummy components. Weird but
  load-bearing — don't "clean up" those imports.
- `@test/*` is a declared alias that nothing currently uses. Prefer `@/…`; ask before introducing it.
- `src/scripts/impl/logger.ts` and its test import `ansi-colors`, which is **undeclared** in
  `package.json` (hoisted from `xenopomp-essentials`). Fine to keep; do not add new undeclared deps
  or remove existing ones without asking.
- Tests are excluded from `yarn build` via `tsconfig.build.json`, and the root config's typecheck
  OOMs on story files, so **no working command typechecks `__tests__/**`** — ESLint here is not
  type-aware either. Vitest only transpiles. Keep test types obviously correct and say in your
  report that they were not typechecked; do not add a tsconfig or `typecheck` script to fix it
  without asking.

## Before finishing

`yarn vitest run <affected files>` → `yarn lint --max-warnings=0` →
`npx tsc -p tsconfig.build.json --noEmit` (source only — tests are not covered, see above).
Paste real output; if a test is skipped or a suite fails, say so.
