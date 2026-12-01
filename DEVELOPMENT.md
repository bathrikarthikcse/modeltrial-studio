# Development Guide — MLBench

## Prerequisites

- [Bun](https://bun.sh/) (`bun.lock` is the committed lockfile for this repository)
- Node.js 20+ (Node.js 22 recommended, matching GitHub Actions CI)

## Local Setup

```bash
bun install --frozen-lockfile
bun run dev
```

Open `http://localhost:3000`.

> Note: Keep `bun.lock` as the single lockfile; avoid generating a parallel `package-lock.json` or `yarn.lock` so CI remains consistent.

## Available Scripts

| Script | Purpose |
| --- | --- |
| `bun run dev` | Start Vite dev server on port `3000` |
| `bun run lint` | Run TypeScript type & syntax check (`tsc --noEmit`) |
| `bun run typecheck` | Run TypeScript compiler check (`tsc --noEmit`) |
| `bun run test` | Run Vitest unit & UI integration tests once |
| `bun run test:watch` | Run Vitest in interactive watch mode |
| `bun run build` | Build production static bundle into `dist/` |
| `bun run preview` | Preview built `dist/` bundle locally |
| `bun run clean` | Remove `dist/` build artifacts |

## Extending MLBench

1. **Algorithms**: Register hyperparameter schemas in `src/config/algorithms.ts`, implement the estimator under `src/core/machine-learning/`, and register it in `createAndFitEstimator` (`src/core/machine-learning/trainer.ts`).
2. **Preprocessing Operations**: Add the operation union type in `src/types/index.ts`, implement train-only fitting (`fitPreprocessingPipeline`) and transform application (`transformRowsWithPipeline`) in `src/core/preprocessing/pipeline.ts`, and expose controls in `src/features/preprocessing/PreprocessingStudioPage.tsx`.
3. **Themes**: All visual tokens live in `src/config/themes.ts` and `src/styles/themes.css`. Always reference CSS custom properties (`var(--text-primary)`, `var(--bg-card)`, `var(--accent-highlight)`, etc.) rather than hardcoding colors inside feature components.

## Pre-PR Verification

```bash
bun run lint && bun run typecheck && bun run test && bun run build
```
