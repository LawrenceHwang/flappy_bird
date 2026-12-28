# Flappy Bird

Fly Swift or Ember across a harbor at sunset. Tap to climb and coast down between the harbor’s armored flight gates. Each clean pass earns a point.

![Swift above the sunset harbor on the title screen, with Story Mode, Infinite Mode and audio controls](./assets/flappy.png)

## Choose a flight

- **Story Mode** has 20 levels. Stay airborne for 30 seconds to clear each one. Gaps narrow as the pace picks up, and towers start moving at level 8.
- **Infinite Mode** lets you chase a high score on Easy, Medium, Hard or Impossible. Collect power-ups to double or triple your score, block one tower collision, slow time or shrink your bird.

Amber lights mark fixed gates and rose lights mark moving ones. A turquoise pulse runs along the armor when you score. Fly through the center for a gold trail. Swift and Ember lower their goggles automatically.

![Ember leaving a turquoise gate with a burst of light behind its wings](./assets/flight.jpg)

## Controls

Choose a mode, then tap, click or press Space to start the countdown. The bird flaps automatically at takeoff. Each additional press gives you one flap.

| Action | Keyboard | Mouse or touch |
| --- | --- | --- |
| Navigate and select | Arrow keys or Tab, then Enter or Space | Click or tap an option |
| Switch birds on the title screen | S | Select the bird or the arrows beside its name |
| Flap | Space | Click or tap the play area |
| Pause or resume | Escape or P | Select the pause icon or Resume |

High scores, bird selection and audio preferences are saved in the current browser.

## Soundtrack and effects

[Listen to *Afterglow*](./src/audio/clips/afterglow.mp3), the original 64-second electronic loop. The music opens up at takeoff and softens during slow motion and pauses. Swift and Ember have distinct wing sounds.

Audio starts after your first interaction. On the title screen, select the **music note** to toggle the soundtrack while keeping effects, or the **speaker** to mute all audio. Both controls are also in the pause menu.

## Run locally

Use Node.js 20.19 or later in the 20.x line, or Node.js 22.12 or newer. The game requires a browser with WebGL 2 for the bird and obstacle models.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite, usually [localhost:5173](http://localhost:5173).

| Command | Purpose |
| --- | --- |
| `npm test` | Run the physics and audio tests with Vitest |
| `npm run build` | Type-check the project and build the static site in `dist/` |
| `npm run preview` | Serve the production build locally |

The [GitHub Pages workflow](./.github/workflows/deploy.yml) installs dependencies, runs tests, builds the game and deploys `dist/` on pushes to `main`. You can also run it manually from GitHub Actions.

## How it works

See the [design principles and review checklist](./docs/design.md) for the art direction, motion, sound and gameplay guidelines.

- [Rendering](./src/graphics/flight-models.ts) uses an orthographic Three.js camera for the animated birds and pre-rendered towers. Canvas 2D combines them with the [harbor layers](./src/entities/Background.ts), particles and interface.
- [Physics](./src/engine/Physics.ts) keeps flight on a 2D plane. The [difficulty settings](./src/modes/DifficultyConfig.ts) control speed, gravity, spacing and tower movement.
- [Audio](./src/audio/AudioManager.ts) uses Web Audio to mix local recordings, filter the soundtrack and vary the timing and pitch of effects.

## License

MIT
