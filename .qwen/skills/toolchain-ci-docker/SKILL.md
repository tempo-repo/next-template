---
name: toolchain-ci-docker
description: Working on CI workflows, the Node version matrix, package.json engines, Dockerfile/compose, the src/scripts runner, husky/lint-staged, ESLint/Prettier/Vitest config files, or dependabot. Load before editing .github/, configs/, Dockerfile, docker-compose.yml, tsconfig*, next.config.ts, or src/scripts/.
---

# Toolchain: CI, Docker, scripts, configs

## The Node matrix is generated, not hand-written

Three artifacts must agree:
`package.json` → `engines.node` (`^22.22.1 || ^24.0.0 || >=26.0.0 <26.3.0`),
`.github/workflows/ci.yml` → `jobs.ci.strategy.matrix.NODE_VERSION` (`22.22.1`, `24.0.0`, `26.0.0`),
and `Dockerfile` → `FROM node:22.22.1-alpine`.

`yarn script:semver` (`src/scripts/sync-node-semver.script.ts`) **rewrites both `package.json`
engines and the ci.yml matrix**: it reads every `package.json` under the cwd, intersects their
`engines.node` with LTS-only ranges plus the latest release fetched from
`nodejs.org/dist/index.json`, then rewrites both files (and reformat ci.yml through
`YAML.stringify`, which can reorder/reflow unrelated keys).

- Don't hand-edit `engines.node` or the matrix as a side effect of another task.
- Don't run `yarn script:semver` unless asked — it needs network access and mutates tracked files.
- `.github/workflows/generate.yml` runs it on a Monday-noon cron weekly and **commits and pushes**
  the result as `GitHub Action <action@github.com>`. That's the intended path.
- If you legitimately change Node support, say so in the summary so the maintainer can run the
  script rather than editing by hand.

## Scripts runner

`yarn script:run <name>` → `src/scripts/run.sh` → `tsx src/scripts/<name>.script.ts`. The file
**must** be named `<name>.script.ts` in `src/scripts/` or the runner errors and prints the
available list. Shared helpers go in `src/scripts/impl/` (re-exported via `impl/index.ts`:
`DevLogger`, `LONGEST_PREFIX_LENGTH`, `writePackageJson`) and are imported as `@scripts/impl`.

Existing scripts: `sync-node-semver` (see above), `pack-env` — regenerates `.env.example` from the
real `.env` by replacing every value with `"YOUR_<UPPER_NAME>"`, preserving comments. Run
`yarn script:pack:env` after adding env vars to `.env`; it never writes `.env` itself.

`src/scripts/**` is excluded from coverage (except `impl/`), uses `console`/`ansi-colors` freely,
and is outside the zod env gate. Note `ansi-colors` and `yaml` are imported directly but
**undeclared** in `package.json` (hoisted transitives from `xenopomp-essentials` /
`yaml-eslint-parser` / `lint-staged`). Don't add new undeclared deps and don't remove these —
ask to declare them properly.

## Docker

Multi-stage `Dockerfile`: `base` (node:22.22.1-alpine, `NODE_ENV=production`, `WORKDIR /app`) →
`deps` (adds `libc6-compat`, `NODE_ENV=development yarn --frozen-lockfile`) → `builder` (copies
`src`, `public`, configs, `.env*`; `yarn run build`) → `runner` (`.next/standalone` + `static` +
`public`, `EXPOSE 3000`, `CMD ["node","server.js"]`). It depends on `output: 'standalone'` in
`next.config.ts` — don't remove that.

`.env*` is copied into the builder, so **env values are baked into the image**. The compose file
carries a comment saying exactly that: `env_file: .env` alone will not change already-baked
`NEXT_PUBLIC_*` values at runtime. Rebuild the image after env changes.

`docker-compose.yml` pins `version: '2.4'`, names the container
`${COMPOSE_PROJECT_NAME}-nextjs`, `restart: unless-stopped`, maps `${PORT:-3000}:3000`.
`COMPOSE_PROJECT_NAME` and `PORT` come from `.env`. Keep the compose file at 2.4 unless asked.

## CI

`.github/workflows/ci.yml` triggers on **every push** and on PRs to `main`. Order: checkout →
setup-node → install yarn if absent → `yarn install --frozen-lockfile` → append
`NEXT_PUBLIC_CANONICAL_URL="http://localhost:3000"` to `.env` and `yarn build` → `yarn lint
--max-warnings=0` → `yarn vitest run --coverage` → coverage report (`if: always()`) →
`yarn build-storybook`.

Consequences: lint warnings fail the build (`--max-warnings=0`); `yarn.lock` must stay in sync
(`--frozen-lockfile`); a broken story blocks CI because Storybook is built. Regenerate the lockfile
with `yarn` when `package.json` changes — never hand-edit it.

Dependabot (`.github/dependabot.yml`): npm, twice monthly (`0 12 1,15 * *`), ignores `*eslint*` and
`*storybook*`, groups `core-deps` (next, next-themes, react, react-dom, tailwindcss, typescript —
minor/patch only), `production-deps`, `development-deps`; commits prefixed `fix(deps)` /
`chore(dev-deps)`, 15 PR cap. Don't add a release-please/semantic-release config; the prefixes
exist for it.

## Config files

- `eslint.config.mjs` composes `eslint-config-next/core-web-vitals` + `/typescript` +
  `eslint-plugin-storybook` flat/recommended + `configs/eslint/index.mjs`. It calls
  `globalIgnores([...])` which **replaces** eslint-config-next's default ignores — the list already
  re-declares them (`.next/**`, `out/**`, `build/**`, `next-env.d.ts`, `coverage`,
  `src/stories/**`, `storybook-static/**`). Anything you remove from that array stops being
  ignored. Project rules belong in `configs/eslint/`, not inline in the root config.
- Root lint runs as `yarn lint` with **no path argument**, so it lints the whole project;
  `configs/.lintstagedrc.json` still passes each staged file to `yarn lint` — slow but intentional.
- `next.config.ts` sets `reactCompiler: true`, `output: 'standalone'`, and
  `typescript.tsconfigPath: './tsconfig.build.json'`, which excludes
  `**/*.test.{ts,tsx}` and `**/*.stories.{ts,tsx}` from the production build. Root `tsconfig.json`
  has `noEmit: true` and includes `node_modules/storybook/dist/manager/runtime.js` — a deliberate
  quirk, leave it. Typecheck with the **root** config; build uses the build config.
- Prettier plugins: `@trivago/prettier-plugin-sort-imports` and `prettier-plugin-tailwindcss`.
  `importOrder` contains `^~/(.*)$`, `^@app/(.*)$`, `^@public/(.*)$` entries for aliases that do
  **not** exist in `tsconfig.json` — dead config, do not adopt those prefixes.
- `.storybook/main.ts`: framework `@storybook/nextjs-vite`, `stories: ['../src/**/*.stories.@(...)']`,
  `staticDirs: ['../public']`, `addons: []`. `.husky/pre-commit` runs
  `lint-staged -c ./configs/.lintstagedrc.json`.

## Git boundaries

The maintainer does all git work himself. Do not `git add`, commit, push, amend, rebase, or create
branches; never pass `--no-verify` to bypass the pre-commit hook. Leave changes in the working tree
and report what you touched. `.idea/runConfigurations/` holds his IDE runners (`Run CI Flow`,
`start_dev`, `storybook_debug`, `test_cov`) — read them for how he actually runs things, don't
rewrite them.

## Before finishing

Config edits: `yarn lint --max-warnings=0` → `npx tsc -p tsconfig.build.json --noEmit` →
`yarn vitest run` → `yarn build`. The root config's typecheck OOMs (see `QWEN.md`
verification gate) — don't try to "fix" it by raising the heap limit. Dockerfile/compose changes can't be verified here without a
daemon — build locally only if Docker is available and the maintainer agrees; otherwise state
clearly that the image was not built.
