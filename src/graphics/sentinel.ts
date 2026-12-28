import * as T from 'three';
import {
  PIPE_CAP_HITBOX_OVERHANG,
  PIPE_CAP_HITBOX_HEIGHT,
  PIPE_WIDTH,
  GAME_HEIGHT,
  GROUND_HEIGHT,
} from '../utils/constants';

const radius = PIPE_WIDTH / 2;
const rim = radius + PIPE_CAP_HITBOX_OVERHANG;
const collar = PIPE_CAP_HITBOX_HEIGHT;
const height = GAME_HEIGHT - GROUND_HEIGHT;
export const sentinelSize = { width: 2 * (rim + 4), height };
type C = CanvasRenderingContext2D;

// Bake the blue sky and western rim light into the armor. Local y=0 faces the gap.
export function createSentinel() {
  const root = new T.Group();
  const finish = new T.MeshBasicMaterial({ vertexColors: true });
  const shadow = '#090b16';
  const titanium = '#3b4863';
  const steel = '#727e99';
  const black = '#171c2e';

  function panel(color: string, z: number, points: number[][], bevel = 0.5) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    const geo = new T.ExtrudeGeometry(shape, {
      depth: 1,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
    });
    const { position, normal } = geo.attributes;
    const colors: number[] = [];
    const base = new T.Color(color);
    const sky = new T.Color('#95cdff');
    const sun = new T.Color('#ffb168');

    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const y = position.getY(i);
      const nx = normal.getX(i);
      const ny = normal.getY(i);

      // Brushed metal tonal modulation + subtle AO darkening directly behind the collar overhang
      const collarAO = y > collar - 2 && y < collar + 16 ? 0.72 + 0.28 * ((y - (collar - 2)) / 18) : 1;
      const brushed = 0.56 + 0.4 * Math.cos(y * 0.036 + x * 0.018);
      const directional = 1 + (0.5 * x) / radius;
      const tint = base.clone().multiplyScalar(brushed * directional * collarAO);

      // Cool twilight skylight on shadow bevels
      tint.add(sky.clone().multiplyScalar(Math.max(0, -nx * 0.26 - ny * 0.25)));
      // Warm sunset key light + sharp western metallic rim catch
      tint.add(
        sun
          .clone()
          .multiplyScalar(
            Math.max(0, nx * 0.96 - ny * 0.34) + 0.3 * Math.pow(Math.max(0, x / rim), 5.5),
          ),
      );
      colors.push(tint.r, tint.g, tint.b);
    }

    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const mesh = new T.Mesh(geo, finish);
    mesh.position.z = z;
    root.add(mesh);
  }

  function slab(color: string, z: number, w: number, y: number, end: number, b = 0.4) {
    panel(
      color,
      z,
      [
        [-w, y],
        [w, y],
        [w, end],
        [-w, end],
      ],
      b,
    );
  }

  slab(shadow, 0, radius - 0.4, collar - 4, height);
  slab(black, 2, rim - 0.5, 0.5, collar - 0.5);
  slab(titanium, 4, rim - 1, 1, 4.2);
  slab(shadow, 4, rim - 0.5, 5, 10.2);
  slab(black, 3, 4.2, 18, height);

  // Structural rail spine segments
  for (let y = 26; y < height; y += 17) slab(titanium, 5, 4.1, y, y + 4.2, 0.25);

  for (const s of [-1, 1]) {
    function fin(color: string, z: number, points: number[][], bevel = 0.5) {
      panel(
        color,
        z,
        points.map(([x, y]) => [s * x, y]),
        bevel,
      );
    }

    // Outer western bronze-lit / eastern slate-lit armor flange
    fin(s === 1 ? '#bb7a5b' : '#4a5c80', 3, [
      [25, 19],
      [29.4, 19],
      [29.4, height],
      [25, height],
    ]);

    for (let y = 23; y < height; y += 112) {
      fin(
        titanium,
        6,
        [
          [5, y + 18],
          [19, y + 4],
          [25, y + 4],
          [25, y + 93],
          [5, y + 113],
        ],
        0.7,
      );
      fin(
        black,
        7,
        [
          [18, y + 7],
          [23, y + 7],
          [23, y + 91],
          [18, y + 96],
        ],
        0.25,
      );
      fin(
        steel,
        6,
        [
          [5, y + 116],
          [25, y + 96],
          [25, y + 112],
          [19, y + 112],
          [5, y + 126],
        ],
        0.32,
      );
      // Scale-establishing cooling louver vents
      for (let j = 0; j < 4; j++) {
        const v = y + 72 + j * 3;
        fin(
          shadow,
          8,
          [
            [8, v],
            [15, v - 7],
            [15, v - 5.4],
            [8, v + 1.6],
          ],
          0.12,
        );
      }
      // Subtle machined corner fastener studs
      fin(
        steel,
        8,
        [
          [7, y + 23],
          [8.6, y + 23],
          [8.6, y + 24.6],
          [7, y + 24.6],
        ],
        0.1,
      );
    }

    // Layered leading edge, with a cutaway for the recessed light bar.
    fin(
      steel,
      7,
      [
        [28, 1],
        [37, 1],
        [37, 19],
        [33, 23],
        [27, 23],
        [21, 17],
        [21, 12],
        [28, 5],
      ],
      0.65,
    );
    fin(
      black,
      9,
      [
        [30, 2],
        [35, 2],
        [35, 17],
        [31, 21],
        [25, 15],
        [25, 11],
        [30, 6],
      ],
      0.3,
    );
    fin(
      titanium,
      8,
      [
        [1, 11],
        [20, 11],
        [27, 18],
        [27, 25],
        [9, 43],
        [1, 43],
      ],
      0.6,
    );
    fin(
      black,
      10,
      [
        [2, 16],
        [18, 16],
        [22, 20],
        [7, 35],
        [2, 35],
      ],
      0.35,
    );
    // Warm copper accent trim bevel
    fin(
      '#d86d38',
      10,
      [
        [26, 23],
        [26, 25],
        [10, 41],
        [10, 39],
      ],
      0.12,
    );
  }

  slab(shadow, 12, 2, 15, height, 0.2);
  return root;
}

function bloom(c: C, x: number, y: number, w: number, h: number, color: string, opacity: number) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = opacity;
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(0.32, color + '66');
  g.addColorStop(1, color + '00');
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

export interface GateView {
  time: number;
  birdX: number;
  birdY: number;
  reducedMotion: boolean;
}

export function drawSentinel(
  c: C,
  tile: HTMLCanvasElement,
  x: number,
  y: number,
  direction: 1 | -1,
  view: GateView,
  passedAt: number | null,
  moving: boolean,
) {
  const length = direction === 1 ? height - y : y;
  if (length <= 0) return;
  const { time, birdX, birdY, reducedMotion } = view;
  const age = passedAt === null ? Infinity : time - passedAt;
  const flash = reducedMotion ? 0 : Math.max(0, 1 - age * 2.5);
  const color = passedAt !== null ? '#29edff' : moving ? '#ff3460' : '#ff6c24';
  const core = passedAt !== null ? '#e6ffff' : moving ? '#ffe5ef' : '#fff6cc';

  c.save();
  c.translate(x, y);
  c.scale(1, direction);

  c.save();
  c.scale(1, -1);
  const pixels = (tile.height * length) / height;
  c.drawImage(
    tile,
    0,
    tile.height - pixels,
    tile.width,
    pixels,
    -sentinelSize.width / 2,
    -length,
    sentinelSize.width,
    length,
  );
  c.restore();

  // Crisp inner-edge chamfer catchlight along the opening lip so the exact gap reads in 100ms
  c.fillStyle = 'rgba(255, 246, 224, 0.28)';
  c.fillRect(-rim + 2, 0.5, (rim - 2) * 2, 1.1);

  // Catch the harbor sun on the leading bevel as the gate crosses the disk.
  const edge = rim * Math.tanh((552 - x) / 30);
  const light = Math.max(0, 1 - Math.hypot(x + edge - 552, y - 209) / 192);
  if (light > 0) {
    bloom(c, edge, 3, 56, 64, '#ff8e42', light * 0.78);
    bloom(c, edge, 3, 15, 18, '#ffdf99', light);
    bloom(c, edge, 3, 114, 1.6, '#ffebb4', light * 0.85);
  }

  // The recessed light tracks the approaching pilot.
  const aim = reducedMotion ? 0 : 17 * Math.tanh((birdX - x) / Math.max(40, Math.abs(birdY - y)));
  c.fillStyle = color;
  c.fillRect(-25, 6, 50, 3.1);
  c.fillStyle = core;
  c.fillRect(-24, 6.6, 48, 1.4);

  for (const side of [-1, 1]) {
    c.fillRect(side * 33 - 1, 4, 2, 5.2);
    for (let i = 0; i < 3; i++) {
      c.fillStyle = i === 0 ? color : '#7b87a0';
      c.fillRect(side * (8 + i * 3) - 0.8, 19, 1.6, 2.8);
    }
    c.fillStyle = core;
  }

  bloom(c, 0, 7, 40, 13, color, 0.52);
  bloom(c, aim, 7, 12.5, 6, core, 0.86);
  bloom(c, aim, 7, 66 + flash * 74, 1.45 + flash, color, 0.66);

  // Center telemetry energy rail
  const railLen = Math.min(68, Math.max(0, length - 15));
  if (railLen > 0) {
    const rail = c.createLinearGradient(0, 15, 0, 15 + railLen);
    rail.addColorStop(0, color);
    rail.addColorStop(1, color + '00');
    c.fillStyle = rail;
    c.fillRect(-0.7, 15, 1.4, railLen);
  }

  // Diegetic vertical track ticks for moving gates (quiet motion telemetry)
  if (moving && passedAt === null && length > 55) {
    const scroll = reducedMotion ? 0 : (time * 24) % 16;
    c.save();
    c.strokeStyle = 'rgba(255, 86, 124, 0.55)';
    c.lineWidth = 1.1;
    c.beginPath();
    for (let cy = 36 + scroll; cy < Math.min(length - 8, 120); cy += 16) {
      c.moveTo(-3.2, cy + 2.5);
      c.lineTo(0, cy);
      c.lineTo(3.2, cy + 2.5);
    }
    c.stroke();
    c.restore();
  }

  // Pass-clear energy pulse running away from the opening along the shaft
  if (flash > 0) {
    const pulse = age * 720 + 12;
    c.save();
    c.beginPath();
    c.rect(-radius, 0, 2 * radius, length);
    c.clip();
    bloom(c, 0, pulse, 14, 52, color, flash);
    bloom(c, 0, pulse, 2.4, 28, core, flash);
    c.restore();
  }

  c.restore();
}
