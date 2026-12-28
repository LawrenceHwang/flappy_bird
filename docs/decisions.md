# Flappy Bird Decision Log

This log preserves historical choices. For current rendering, audio, interface and gate guidance, follow the [design principles](./design.md). The earlier SVG pipeline, procedural soundtrack and cap alignment details have since changed.

## Decision 1: Use HTML5 Canvas instead of DOM rendering

**Decision**

Use a canvas-driven renderer for gameplay and canvas-drawn menus.

**Why**

- Better control over frame timing
- Lower layout overhead than DOM-heavy animation
- Easier to keep motion smooth on lower-powered devices

## Decision 2: Use Vanilla TypeScript with Vite

**Decision**

Use Vanilla TypeScript rather than a UI framework for gameplay.

**Why**

- Minimal runtime overhead
- Clearer game-loop ownership
- Easier static deployment

## Decision 3: Keep the app static-host friendly

**Decision**

Design everything to work on GitHub Pages and local hosting.

**Why**

- No backend is required
- Build output can be served from any static host
- `localStorage` is enough for scores and settings

## Decision 4: Use a hybrid Canvas + SVG art pipeline

**Decision**

Render the game in Canvas, but use shipped SVG art for key birds, rewards, pipes, and world layers where authored art provides a materially better result than pure procedural drawing.

**Why**

- Premium art direction needs stronger silhouettes, materials, and scene depth than procedural primitives alone delivered
- Compact SVG assets keep the build static-host friendly and small enough to preload once at startup
- Canvas still owns compositing, motion, particles, hitbox alignment, and final presentation, so gameplay code stays structurally the same

## Decision 5: Procedural audio instead of sound files

**Decision**

Use the Web Audio API for both sound effects and background music.

**Why**

- Avoids audio asset management
- Keeps the build lightweight
- Allows music and effects to be tuned directly in code

## Decision 6: Favor forgiving physics over strict imitation

**Decision**

Tune gravity, flap strength, pipe spacing, and gap sizes to reduce frustration.

**Why**

- The goal is approachable gameplay, not punishing precision
- Players should feel capable of recovering from mistakes
- Top-edge contact is treated as a clamp, not a fail state

## Decision 7: Preserve aspect ratio while maximizing viewport usage

**Decision**

Use a fixed logical resolution with responsive CSS scaling.

**Why**

- Keeps gameplay geometry predictable
- Lets the canvas grow to the visible browser area
- Avoids distortion across desktop and mobile devices

## Decision 8: Centralize graphics tokens and UI chrome

**Decision**

Keep premium art direction in a dedicated graphics layer (`src/graphics/theme.ts`, `ui-kit.ts`, and `assets.ts`) rather than scattering style decisions across scenes and entities.

**Why**

- Consistency matters more once the game has authored art and premium overlays
- Shared helpers reduce one-off Canvas implementations that drift visually over time
- Future graphics iterations can land with smaller, safer changes because the visual contracts are centralized

## Decision 9: Sub-stepped simulation instead of render-interpolated fixed step

**Decision**

Split each frame's capped delta time into equal simulation sub-steps of at most `1/120 s` (`splitFrame`) instead of maintaining an accumulator plus previous/current render interpolation state.

**Why**

- Simpler state management with zero interpolation bookkeeping across entities
- Keeps flap arcs and smoothing consistent across 30, 60, and 144 Hz refresh rates within 1 px
- Eliminates frame-rate slowdown artifacts without introducing visual snap or lag

## Decision 10: Ellipse bird collider and art-aligned pipe hitboxes

**Decision**

Collide the bird against pipes and the ground as an ellipse fitted to the visible body, and collide pipes using body-plus-cap boxes with the cap SVG shifted to align with the gap edge. Keep a generous AABB for reward pickups.

**Why**

- Collisions match what the player actually sees on screen (no phantom cap overhang or invisible gap intrusions)
- Forgives diagonal corner near-misses that rectangular bird hitboxes unfairly punish
- Aligns with Decision 6's approachable, forgiving game feel

## Decision 11: One input action per press, flaps fire on press

**Decision**

Emit only `flap` for `Space` / `touchstart` and `confirm` for `Enter`, ignore `KeyboardEvent.repeat`, and handle mouse flaps on `mousedown` rather than `click`.

**Why**

- Eliminates double-callback bugs (duplicate high-score saves on death, double-toggling the pause sound control, double quit triggers)
- Cuts input latency by triggering flaps on press instead of waiting for button release
- Prevents held keys from auto-flapping continuously

## Decision 12: Guarantee reachable pipe gaps

**Decision**

Constrain every newly spawned pipe's gap center to `getReachableGapRange(...)` based on pipe spacing, un-slowed scroll speed, gap slack, and oscillation amplitude.

**Why**

- Fully random gap placement can generate physically impossible consecutive climbs on Hard, Impossible, and late Story levels
- Preserves vertical variety while ensuring every sequence can be cleared with fair play
