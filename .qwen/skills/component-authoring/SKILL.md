---
name: component-authoring
description: Creating or editing a React component in this repo — folder anatomy, .props.ts/.variants.ts split, cva variants, morphable `as` prop, @ui/kit barrel imports, Storybook stories via StoryBuilder, and the server/client boundary. Load before writing any file under src/components/.
---

# Component authoring

Rules only. **Read the cited exemplar before imitating it** — the code is ground truth and this
file is the shorter path to it.

## Folder anatomy

One PascalCase folder per component, files named after the component:

```
src/components/<group>/<Component>/
  Component.tsx          # required
  Component.props.ts     # required
  Component.stories.tsx  # required
  Component.variants.ts  # only when the component has cva variants
  Component.module.scss  # legacy only — never add one without asking
```

Register the component in its group barrel (`src/components/ui-kit/index.ts`,
`src/components/layout/index.ts`, `src/components/ui/index.ts`) with `export * from './X/X'`.
New folders are PascalCase; `stacks/z-stack/` and the `HStack` living inside `stacks/VStack/`
are legacy exceptions — do not rename them.

Exemplars: `src/components/ui-kit/Button/` (richest: variants + morphing + icons),
`src/components/layout/LimitedContainer/` (CSS custom-property defaults),
`src/components/ui/ExampleView/` (composed view, `'use client'`, scss module).

## Declaration style

`export function Component<Props>({ ... }: Props)`. Not `export const X: FC<Props>` — the existing
`FC` components (`ExampleView`, `InputField`, `Heading`-adjacent) are legacy. Use generics where
the component morphs: `export function Button<C extends FieldAlikeComponent = 'button'>`.
Type-only imports always use `import type` (ESLint error otherwise).

## Props

- Props type/interface goes in `Component.props.ts`, never inline in the `.tsx`.
- Variant props come from the variants file: `ButtonVariantsType & ...` intersected into props,
  not hand-written unions.
- Morphable components reuse `Morphable<C>` / `FieldAlikeComponent` from
  `src/components/ui-kit/Field/Field.props.ts` rather than redefining `as?: ElementType`.
- Rest props forward with `{...props}` **after** explicit props are destructured.
- Advanced helper types: `SelectKeys` in `src/types/select-keys.ts`; `VariableFC` from
  `xenopomp-essentials` (see `Spacer`).

## Variants (cva)

`Component.variants.ts` exports exactly two things:
`export const componentVariants = cva(base, { variants, defaultVariants })` and
`export type ComponentVariantsType = VariantProps<typeof componentVariants>`.
Compose classes with `clsx`, apply at the call site as `componentVariants({ variant })`.

**Sizing/spacing values need approval per component.** Because the design tokens are a stub the
maintainer rewrites by hand, do not invent a new literal (`gap-[0.9rem]`, `text-[1.7rem]`). Propose
the value and wait. Reusing an existing literal from a sibling component is fine.

Exemplars: `Button.variants.ts`, `VStack.variants.ts` (factory function shared by two stacks, SCSS
module classes fed into cva), `LimitedContainer.variants.ts`.

## Composition rules

- ui-kit primitives render through `Field` so field-like styles stay shared — see how `Button`
  wraps `Field` and passes `as` through.
- `@ui/kit` is a **barrel alias only**; there is no `@ui/kit/Button`. Internal kit files import
  each other through `@ui/kit` (`Button.tsx` does `import { Field } from '@ui/kit'`).
- Everything outside ui-kit imports through its group barrel: `@/components/layout`,
  `@/components/ui`.
- Icons: `lucide-react`, mapped into props as `${position}Icon` via the `MapIconNames` pattern in
  `Button.props.ts`. Semantics matter: `undefined` = render nothing, `null` = render an invisible
  spacer box so text stays aligned. Icon size is currently a literal `16` in `Button.tsx`.

## Server / client boundary

Server component by default. Add `'use client'` as the first line only on the smallest leaf that
needs state, effects, browser APIs, or event handlers. Never add it to a page or layout to work
around an import error. `src/app/providers/RQProvider.tsx` and `ExampleView.tsx` show the correct
placement. Do not add `useMemo`/`useCallback`/`React.memo` — `reactCompiler: true` handles it.

## Stories

Every component ships `Component.stories.tsx`:

```
const meta = { title, component, tags: ['autodoc'], parameters: { layout: 'centered' } }
  satisfies Meta<typeof Component>;      // Meta from '@storybook/nextjs-vite'
export default meta;
const builder = new StoryBuilder().defineMeta(meta).defineSharedProps({...});
export const Base = builder.buildStory({});
```

`StoryBuilder` (`src/utils/storybook/story-builder.ts`) is a **chained immutable builder**: each
call returns a new instance, `buildStory(partial)` deep-merges `{ args: sharedProps }` with the
partial. There is no `.build()`, and mutating a builder does nothing — always reassign. Pass the
component generic (`new StoryBuilder<typeof ExampleView>()`) when TypeScript can't infer meta from
a later `.defineMeta`.

- Title tiers: `'UI Kit / Button'`, `'UI Kit / Fields / Core field'`, `'Layout / Stacks / VStack'`,
  `'Views / <Name>'` for `src/components/ui/`. (`Example/View`, `Containers/Limited container` are
  legacy shapes — don't copy them.)
- Export names PascalCase describing the scenario: `Base`, `WithIcons`, `Primary`, `Danger`.
  `Preserving_space` is legacy.
- One named export per meaningful variant/state; drive variant stories through `args` and complex
  ones through `render: args => ...` with `{...args}` spread last.
- Add `argTypes` with `control: { type: 'select' }` + explicit `options` when a cva variant should
  be tunable in the Controls panel (see `Button.stories.tsx`).
- Stories are coverage-excluded and need no tests.

## Formatting that trips people up

Prettier here enforces `singleAttributePerLine: true` (every JSX attribute on its own line),
`jsxSingleQuote: true`, `singleQuote`, `arrowParens: 'avoid'`, 2-space tabs, and sorted imports
with blank-line separation in this order: third-party → `@ui/kit` → `@/…` → `@root/…` → `@test/…`
→ `@scripts/…` → `../` → `./`. Do not hand-format to match; run the formatter through
`npx prettier --check <file>` and fix, or let `lint-staged` handle it on the maintainer's commit.
Never adopt `~/`, `@app/`, or `@public/` — those `importOrder` entries are dead, the aliases don't
exist.

## Before finishing

`yarn lint --max-warnings=0` → `npx tsc -p tsconfig.build.json --noEmit` → `yarn vitest run` for the
affected files → `yarn build-storybook` if stories changed (the only real check on story files —
`tsconfig.build.json` excludes them and the root config OOMs). Component behavior tests are required
too — see the `testing-conventions` skill.
