# Flight design principles

**A small, determined pilot crosses an enormous harbor at sunset.** The player should want to look after this bird, then feel skilled flying it. Aim for the warmth of a character film and the physical scale of an aviation sequence. Teens and adults should enjoy spending time here. Let the humor come from how seriously the bird takes the flight.

![Swift framed by the setting sun, with the title and mode choices to the left](../assets/flappy.png)

## What wins when ideas compete

1. **Trust the flight.** An input feels immediate. A near miss looks fair. Players can explain a failure from what they saw.
2. **Protect the pilot and the next opening.** Look at a small gameplay frame for one second. Can you point to both? If a highlight, reward or score steals the first glance, quiet it.
3. **Give the world scale.** Contrast the bird’s soft, compact silhouette with long architectural lines, distant lights and heavy machinery. Keep open sky around the flight path.
4. **Give the bird character through behavior.** The goggles come down just before a gate. The scarf trails the body. A precise pass earns a brief flourish. One well-timed gesture carries more personality than a permanent grin or a stream of sparkles.
5. **Make detail earn its place.** A seam explains construction, a reflection locates the sun, a light communicates state. Remove details that do none of those jobs.

The first two principles hold across every theme. The harbor, materials and palette below are the current art direction. New settings can evolve them while preserving the hierarchy.

## A worked example — the flight gate

![Ember clears a gate as sunlight catches the next opening](../assets/flight.jpg)

The earlier gate had brass ribs, gold wings and a mechanical eye. At flight speed every gate became another face competing with the pilot. The successful idea was that the gate noticed the bird. Keep that interaction in a moving highlight along a recessed slit.

Build the next object in the same order.

1. **Block the silhouette.** Start in flat gray at gameplay size. A gate needs a heavy shaft, a distinct collar and an unmistakable inner edge. Check the shortest exposed shaft and both extremes of travel.
2. **Explain the construction.** Give the broad plates a load to carry. Use bevels where light would catch, recesses where parts meet and a few small vents to establish scale. Leave large surfaces quiet.
3. **Place it in the scene.** Cool skylight separates the shadow side. A warm reflection strengthens near the sun. Restrict bloom to light sources and keep the solid edge legible against the solar disk.
4. **Let it respond.** The slit tracks the approaching pilot. A pass sends light away from the gap along the armor. Let the effect decay while attention moves ahead. Clear the state when a gate is recycled.
5. **Subtract once.** Turn off the flare and particles. If the object loses its identity, improve its shape or lighting before adding effects back.

Apply the reasoning to other objects. For a shield pickup, try a distinct enclosing silhouette, a glint on the exposed curve and a short closing motion on collection. Copying the gate’s vents onto the shield would add detail without explaining protection.

## Color, composition and interface

| Element | Direction | Check |
| --- | --- | --- |
| Harbor | Indigo shadows, apricot horizon, softer and lower-contrast distant layers. Use parallax to separate distances. | Towers, bridge cables and windows recede behind the playable edges. |
| Pilot | Keep the eye, beak, wing sweep and scarf distinct. Give Swift and Ember their own color and wing sound. | Both read against the sun, mountains and dark buildings. |
| Gate lights | Amber for fixed, rose for moving, turquoise for cleared. Reserve the gold flight trail for a center pass. | Motion and position help convey state. The opening remains clear in grayscale. |
| Title | Give the pilot and title room on opposite sides. Use the sun to frame the face. | A new player can find the primary action without reading the control legend. |
| HUD and menus | Warm ivory type on dark ink, amber emphasis for the primary action. Use Anton for display, Space Grotesk for controls and IBM Plex Mono for compact hints. | Focus, selection and disabled states remain distinct. Keep the central flight corridor clear. |

Use the [shared UI helpers](../src/graphics/ui-kit.ts). Check keyboard focus and touch targets at the smallest intended display size. Keep labels short and direct. Give every screen a clear next action.

## Motion and sound

- Keep the horizontal game on one 2D plane. Use pitch, wing articulation, fabric lag, lighting and parallax to suggest depth. Camera movement must never change the player’s estimate of the opening.
- Tie anticipation to time until contact so it works at different speeds. Start the flap on input. Let secondary motion settle afterward. Keep cosmetics independent of collision and scoring.
- Give ordinary actions the smallest sound that still reads. A flap repeats hundreds of times. Listen through a full run for harsh attacks, excessive bass and tiring repetition. Keep the score ping distinct from impact and shield break.
- Use [Afterglow](../src/audio/clips/afterglow.mp3) as the musical reference. Let the mix open at takeoff and recede on pause. Keep music and master sound independently controllable. Every essential cue should survive muted play.
- Respect reduced motion. Preserve the clear state and score while suppressing nonessential tracking, pulses, shake and flashes.

## Review before shipping

Choose checks that exercise the change. Report what you actually saw or heard and any untested conditions.

- **Compare like with like.** Capture the same scene before and after at the same size. Inspect at the logical 800 × 450 resolution and on a small landscape display. Compare the first thing your eye finds.
- **Play the hard case.** Try a moving gate against the sun, a close edge pass and a fast sequence with a pickup. Watch the next opening while feedback fires. Check a miss, retry and pause/resume for stale effects.
- **Check alternatives.** Try both pilots, reduced motion and muted play. For audio changes, also listen on headphones and a small speaker across a music loop.
- **Check the cost.** Run `npm test` and `npm run build` for code changes. Inspect the production preview in motion. Compare frame pacing on the same device when changing rendering. Automated tests cannot judge readability or sound.
- **Keep the references honest.** Refresh affected README images from the running build when the visible baseline changes. Record the design reason here if a new direction supersedes an example.

## Gameplay

### Core loop

- The world scrolls left to simulate forward movement.
- The player starts each run with `Space`, `Enter`, click, or tap, then sees a `3-2-1` countdown before motion begins; the bird hovers during the intro and auto-flaps upward when play starts (`AUTO_FLAP_ON_START`).
- The player presses `Space`, mouse-down, or taps to flap upward during gameplay.
- Gravity pulls the bird down when not flapping.
- Passing a pipe (bird center passing pipe center) increases score.
- Hitting a pipe or the ground causes failure.
- Hitting the top of the screen does **not** fail the run; the bird is clamped to the top border.
- The first pipe is intentionally brought in sooner than later obstacles so the opening seconds feel less empty.

### Story mode

- 20 levels
- 30 seconds per level
- Difficulty ramps over time by tightening gaps, increasing speed, reducing spacing, and enabling moving pipes later in the campaign

### Infinite mode

- Difficulties: Easy, Medium, Hard, Impossible
- Endless play
- Random rewards can spawn in pipe gaps:
  - **Multiplier**: temporary `2x` or `3x` score
  - **Shield**: blocks one pipe collision
  - **Slow motion**: halves the run speed temporarily
  - **Shrink**: reduces both the bird's visual size and hitbox temporarily

### Cosmetics

- The start screen exposes a quick skin switch.
- Players can cycle between Swift and Ember without leaving the main menu.
- The selected skin is cosmetic only and persists in `localStorage`.

## Physics Design

The physics live in a pure, DOM-free module (`src/engine/Physics.ts`) covered by unit tests (`tests/physics.test.ts`).

- **Sub-stepped 120 Hz simulation:** `GameLoop` caps frame delta at `SIM_MAX_FRAME_DT` (0.1 s) and splits each frame into equal sub-steps of at most `SIM_MAX_STEP` (1/120 s) so jump arcs stay consistent across 30, 60, and 144 Hz displays.
- **Apex hang and fall gravity:** Gravity eases to `0.6x` near the apex (`|velocity| < 0.9`) and increases to `1.15x` while falling, keeping jump height readable and forgiving.
- **Nose-up hold rotation:** Target pitch stays pitched up until velocity exceeds `ROTATION_DIVE_VELOCITY` (2.4 px/frame), then smoothly tilts nose-down via frame-rate independent exponential smoothing (`approachExp`).
- **Ellipse bird collider:** Pipe and ground collisions use an ellipse fitted to ~85% of the visible bird body so corner near-misses don't trigger unfair deaths. Rewards keep a generous AABB pickup box.
- **Art-aligned pipe hitboxes:** Pipe collision boxes include both bodies and caps (`getPipeHitboxes`), and the [gate model](../src/graphics/sentinel.ts) uses those same width, overhang and collar dimensions.
- **Reachable gap generation:** `PipeManager` constrains each new pipe's gap center to `getReachableGapRange(...)` based on pipe spacing, base scroll speed, gap slack, and oscillation range so consecutive gaps remain physically reachable even on Hard, Impossible, and late story levels.
- **Death fall:** On death, the bird pops slightly upward (pipe hit) or drops straight (ground hit) under heavier gravity, rotates nose-down, and squashes slightly on landing before the continue prompt appears.
- **Power-up smoothing and safety:** Slow-mo eases speed in and out (`SLOWMO_EASE_RATE`); shrink eases scale smoothly and delays growing if expansion would overlap a pipe; shield break grants `SHIELD_GRACE_DURATION` (1.0 s) of blinking invulnerability.
- **Top border:** Hitting the top of the screen clamps position instead of failing the player.

## Interaction Design

- **One action per press:** `Space` and `touchstart` emit only `flap`; `Enter` emits `confirm`. Menu scenes accept both, preventing duplicate saves or double-toggling pause controls.
- **Press-triggered flaps:** Mouse flaps fire on `mousedown` (left button) and touch flaps fire on `touchstart` for minimal latency, with `FLAP_DEBOUNCE_MS` (40 ms) preventing accidental bounce.
- **Key repeat ignored:** Held `Space`, `Enter`, `Escape`, and `P` repeat events are dropped in `InputManager`.
- **Auto-pause and resume countdown:** Losing window focus (`blur`) or hiding the tab (`visibilitychange`) automatically pauses active gameplay. Resuming runs a `1.5 s` countdown (`2 … 1`) before play continues.
- **Dead-screen lockout and exit guards:** Input is locked for `DEAD_INPUT_LOCKOUT` (0.35 s) after reaching `dead`, and `finishRun` / `finishLevel` guard against duplicate end-of-run callbacks.
- **Impact feedback:** Pipe/ground deaths trigger a 90 ms hit-stop, damped screen shake, white flash, centered particle burst, and optional mobile haptic vibration (`navigator.vibrate`). Shield breaks trigger a lighter 50 ms hit-stop, subtle shake, and burst. Respects `prefers-reduced-motion` by disabling shake and softening the flash.

## Rendering Design

### Resolution model

- Internal logical resolution: `800 x 450`
- Display scaling preserves the aspect ratio
- The canvas fills the browser's visible area as much as possible without distortion
- HiDPI displays are supported through device pixel ratio scaling

### Rendering and audio implementation

- [Three.js studio](../src/graphics/flight-models.ts) renders animated pilots with an orthographic camera. Bake static gate geometry once at double resolution and reuse it for both halves.
- [Canvas composition](../src/entities/Background.ts) layers the harbor behind the models. Draw changing gate lights and pass effects over the cached geometry. Avoid constructing meshes or textures in the frame loop.
- [Gate tests](../tests/sentinel.test.ts) cover moving openings, pooled state and cosmetic independence from physics.
- [AudioManager](../src/audio/AudioManager.ts) mixes local music and effects with Web Audio. Keep playback tied to game state and browser interaction.

## Architecture

### Engine

- `Game.ts` orchestrates the application
- `GameLoop.ts` drives the `requestAnimationFrame` render loop and sub-steps updates at up to 120 Hz (`SIM_MAX_STEP`)
- `Physics.ts` holds pure, DOM-free flight, rotation, collision, and reachability functions
- `Renderer.ts` manages logical and physical canvas sizing
- `InputManager.ts` normalizes keyboard and touch input

### Play Systems

- `Bird.ts`, `Pipe.ts`, `PipeManager.ts`, `Reward.ts`, `RewardManager.ts`, and `Background.ts` handle simulation and rendering
- `GameScene.ts` owns active gameplay state
- `SceneManager.ts` manages transitions between menu, gameplay, completion, and game over states

### Graphics Foundation

- `Background.ts`, `Bird.ts`, `Pipe.ts`, and `Reward.ts` render through the shared art system while preserving their gameplay APIs and hitbox semantics
- `HUD.ts` is the canonical in-run HUD renderer
- Menu, pause, game-over, and level-complete scenes share common UI chrome instead of maintaining separate panel/button implementations

### Persistence

- `ScoreManager.ts` stores scores in `localStorage`
- `AudioManager.ts` stores player sound preferences and the selected bird skin in `localStorage`

## Performance Strategy

- `requestAnimationFrame` loop
- Delta-time based updates
- Object pooling for particles and pipes
- Reuse cached harbor layers and baked gate art across frames
- Shared UI helpers reduce repeated scene-local drawing logic and keep visual changes centralized

## Deployment

- Static build output from Vite
- Relative asset paths for local hosting and GitHub Pages
- GitHub Actions workflow provided for Pages deployment
