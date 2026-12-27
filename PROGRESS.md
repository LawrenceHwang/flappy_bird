# Flappy Bird - Development Progress

Original prompt: Elevate physics and interaction for a better gameplay experience, planned for step-by-step execution.

## Current Status

All 7 implementation phases of `docs/physics-interaction-plan.md` are
complete on branch `feat/physics-interaction-polish` and verified with
`npm test` (13/13 Vitest tests) and `npm run build` (`tsc && vite build`).
Ready for manual browser/device QA.

## Current Focus

- Run the 18-item manual QA checklist from `docs/physics-interaction-plan.md`.

## Key Decisions

- Sub-stepped 120 Hz simulation via `splitFrame` instead of render-interpolated fixed step (Decision 9).
- Pure DOM-free `src/engine/Physics.ts` with Vitest unit tests (`tests/physics.test.ts`).
- Ellipse bird collider + cap-inclusive, art-aligned pipe hitboxes (Decision 10).
- One input action per press, `mousedown` flaps, and ignored key repeats (Decision 11).
- Reachable consecutive pipe gaps even under oscillation (Decision 12).
- Impact feedback (hit-stop, shake, flash, squash/stretch, optional haptics) respecting `prefers-reduced-motion`.

## Completed In This Pass

- **Phase 0:** Created `feat/physics-interaction-polish`, verified baseline build, and committed `docs/physics-interaction-plan.md`.
- **Phase 1:** Added tuning constants (`src/utils/constants.ts`), replaced `src/engine/Physics.ts` with pure helpers, installed `vitest@^5.1.2`, and added `tests/physics.test.ts`.
- **Phase 2:** Updated `src/engine/GameLoop.ts` to split each frame into equal sub-steps capped at `SIM_MAX_STEP` (`1/120 s`).
- **Phase 3:** Rewrote `src/entities/Bird.ts` with apex/fall gravity, nose-up hold rotation, idle hover, squash-and-stretch, death fall with landing squash, `opacity`, and ellipse collider.
- **Phase 4:** Updated `src/entities/Pipe.ts` to align cap art with the gap edge and expose `getHitboxes()`, and updated `src/entities/PipeManager.ts` to enforce reachable consecutive gaps.
- **Phase 5:** Updated `src/scenes/GameScene.ts` with ellipse/cap collisions, center-to-center scoring, dying-to-dead flow, shield grace, eased shrink/slow-mo, centered particles/shield glow, hit-stop/shake/flash/haptics, `prefers-reduced-motion`, auto-pause on blur/hidden, 1.5 s resume countdown, dead-screen input lockout, `mousedown` flaps, and double-exit guards.
- **Phase 6:** Updated `src/engine/InputManager.ts` to emit a single action per press, share `FLAP_DEBOUNCE_MS`, and ignore key repeats.
- **Phase 7:** Updated `docs/design.md`, `docs/decisions.md`, and `PROGRESS.md`.

## Remaining Risks / Re-test

- Manual browser QA has not been executed yet; run all 18 items in `docs/physics-interaction-plan.md` across Chrome desktop (including CPU throttling and `prefers-reduced-motion`) and touch emulation/mobile.
- Confirm cap-edge visual alignment, jump arc feel, and `AUTO_FLAP_ON_START` / `RESUME_COUNTDOWN_DURATION` tuning match expectations.
