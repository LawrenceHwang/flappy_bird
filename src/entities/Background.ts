type C = CanvasRenderingContext2D;
const tau = Math.PI * 2;

function wash(c: C, y: number, h: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function line(c: C, x: number, y: number, u: number, v: number, color: string, w = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}

function glow(c: C, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(0.45, color.slice(0, 7) + '44');
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function paint(w: number, h: number, draw: (c: C) => void) {
  const el = document.createElement('canvas');
  el.width = w * 2;
  el.height = h * 2;
  const c = el.getContext('2d')!;
  c.scale(2, 2);
  draw(c);
  return el;
}

interface TwinkleStar {
  x: number;
  y: number;
  r: number;
  phase: number;
  bright: boolean;
}

interface Beacon {
  x: number;
  y: number;
  phase: number;
  color: string;
}

// Deterministic so each piece of the shoreline keeps its identity across runs.
function harbor() {
  let seed = 37;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const stars: TwinkleStar[] = [];
  const beacons: Beacon[] = [
    { x: 710, y: 177, phase: 0, color: '#ff4f45' },
    { x: 455, y: 264, phase: 1.3, color: '#ffd082' },
    { x: 625, y: 264, phase: 2.1, color: '#ffd082' },
    { x: 1188, y: 214, phase: 3.4, color: '#ff4f45' },
    { x: 1448, y: 242, phase: 4.9, color: '#ff604a' },
  ];

  function cloudStrip(
    c: C,
    x: number,
    y: number,
    w: number,
    h: number,
    body: string,
    rim: string,
    wrapW: number,
  ) {
    const drawAt = (ox: number) => {
      c.save();
      c.translate(ox, y);
      c.rotate(-0.048);
      for (let i = 0; i < 95; i++) {
        const a = ((i * 73) % 100) / 50 - 1;
        const u = ((i * 37) % 100) / 100;
        const v = ((i * 53) % 100) / 100;
        const b = (1 - a * a) * (0.28 + u * 0.72);
        const r = w * (0.03 + v * 0.22);
        const cy = -b * h * (0.38 + 0.42 * Math.sin(a * 5.2) + 0.2 * Math.sin(a * 14));
        c.fillStyle = i < 20 ? rim : body;
        c.beginPath();
        c.ellipse(w * a, cy + (i < 20 ? h * 0.25 : 0), r, 0.5 + u * h * 0.23, 0, 0, tau);
        c.fill();
      }
      c.restore();
    };
    drawAt(x);
    if (x - w < 0) drawAt(x + wrapW);
    if (x + w > wrapW) drawAt(x - wrapW);
  }

  // Layer 0: Rich cinema sunset sky, volumetric sun corona, crepuscular light shafts
  const sky = paint(800, 450, (c) => {
    c.fillStyle = wash(
      c,
      0,
      320,
      '#101233',
      '#271c52',
      '#583476',
      '#b44f82',
      '#f47a63',
      '#ffc675',
    );
    c.fillRect(0, 0, 800, 450);

    // Warm horizon bounce
    glow(c, 552, 214, 330, '#ff8742a6');
    glow(c, 552, 209, 215, '#ffaa4fd6');

    // Feathered volumetric sunset light shafts fanning softly across the upper harbor
    c.save();
    c.translate(552, 209);
    for (let i = 0; i < 6; i++) {
      const angle = -2.68 + i * 0.34;
      const halfSpan = 26 + (i % 3) * 12;
      c.save();
      c.rotate(angle);
      // Soft feathered shaft using 3 nested translucent beams (zero hard geometric edges)
      for (const [wScale, aScale] of [
        [1.0, 0.032],
        [0.58, 0.042],
        [0.26, 0.038],
      ]) {
        const half = halfSpan * wScale;
        const ray = c.createLinearGradient(0, 0, 420, 0);
        ray.addColorStop(0, `rgba(255, 224, 158, ${aScale})`);
        ray.addColorStop(0.55, `rgba(255, 178, 112, ${(aScale * 0.45).toFixed(4)})`);
        ray.addColorStop(1, 'rgba(255, 178, 112, 0)');
        c.fillStyle = ray;
        c.beginPath();
        c.moveTo(0, -4 * wScale);
        c.lineTo(420, -half);
        c.lineTo(420, half);
        c.lineTo(0, 4 * wScale);
        c.closePath();
        c.fill();
      }
      c.restore();
    }
    c.restore();

    // High-altitude twilight stars
    for (let i = 0; i < 320; i++) {
      const x = rand() * 800;
      const y = rand() * 170;
      const fade = Math.max(0, 1 - y / 172);
      const r = rand() ** 4 * 1.15 + 0.2;
      c.fillStyle = `rgba(255, 246, 236, ${(0.25 + fade * 0.58).toFixed(2)})`;
      c.fillRect(x, y, r, r);
      if (i % 24 === 0 && y < 140) {
        stars.push({ x, y, r: r + 0.6, phase: rand() * tau, bright: i % 48 === 0 });
      }
    }

    // Layered solar corona & limb-softened setting sun
    glow(c, 552, 209, 152, '#ffbc57df');
    glow(c, 552, 209, 106, '#ffe08ecc');

    const sunGrad = c.createRadialGradient(544, 192, 12, 552, 209, 92);
    sunGrad.addColorStop(0, '#fffef2');
    sunGrad.addColorStop(0.58, '#fff2bc');
    sunGrad.addColorStop(0.88, '#ffc36a');
    sunGrad.addColorStop(1, '#ff9e58');
    c.fillStyle = sunGrad;
    c.beginPath();
    c.arc(552, 209, 90, 0, tau);
    c.fill();

    // Soft atmospheric rim blend around the sun disk
    c.save();
    c.strokeStyle = 'rgba(255, 240, 190, 0.42)';
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(552, 209, 90.5, 0, tau);
    c.stroke();
    c.restore();

    // Delicate sunset haze wisps crossing the lower solar limb
    for (let i = 0; i < 12; i++) {
      const x = 425 + rand() * 195;
      const y = 236 + rand() * 52;
      const len = 52 + rand() * 115;
      const wisp = c.createLinearGradient(x, y, x + len, y);
      wisp.addColorStop(0, 'rgba(255, 152, 102, 0)');
      wisp.addColorStop(0.35, 'rgba(255, 158, 108, 0.46)');
      wisp.addColorStop(0.75, 'rgba(255, 196, 128, 0.35)');
      wisp.addColorStop(1, 'rgba(255, 152, 102, 0)');
      line(c, x, y, x + len, y - 0.8, wisp as unknown as string, 0.7 + rand() * 1.6);
    }

    // Distant cirrus streaks high in the twilight
    for (let i = 0; i < 38; i++) {
      const x = rand() * 800;
      const y = 84 + rand() * 140;
      line(c, x, y, x + 28 + rand() * 75, y - 1.8, 'rgba(255, 184, 148, 0.24)', 0.3 + rand() * 0.8);
    }
  });

  // Layer 1: Seamless drifting twilight cloud bank (wraps every 800px)
  const clouds = paint(800, 300, (c) => {
    cloudStrip(c, 675, 36, 156, 16, '#2d215288', '#d2619977', 800);
    cloudStrip(c, 175, 64, 245, 22, '#2d2156a6', '#be579382', 800);
    cloudStrip(c, 455, 96, 130, 12, '#6d3c7494', '#ff8d7a80', 800);
    cloudStrip(c, 108, 144, 232, 32, '#532d68cc', '#ef678dcc', 800);
    cloudStrip(c, 354, 128, 92, 7, '#a54a809c', '#ffa388b8', 800);
    cloudStrip(c, 738, 170, 112, 10, '#ea6c77c4', '#ffca7ec8', 800);
    cloudStrip(c, 772, 232, 154, 12, '#f98f60c8', '#ffd082cc', 800);
    cloudStrip(c, 226, 226, 218, 15, '#cf587bc4', '#fd9574cc', 800);
  });

  // Layer 2: Seamless periodic coastal mountains with atmospheric haze
  const mountains = paint(800, 340, (c) => {
    const palette = [
      ['#e27b78', '#c85f76'],
      ['#ba5674', '#974572'],
      ['#823f72', '#643269'],
      ['#553060', '#3d2553'],
    ];
    for (let i = 0; i < 4; i++) {
      const [topCol, botCol] = palette[i];
      c.fillStyle = wash(c, 220 + i * 14, 115, topCol, botCol);
      c.beginPath();
      c.moveTo(0, 340);
      for (let x = 0; x <= 800; x += 2) {
        const theta = (x / 800) * tau;
        const ridge =
          Math.sin(theta * 2 + i * 1.4 + 0.6) * (15 - i * 1.5) +
          Math.sin(theta * 5 + i * 2.1) * (7.5 - i * 0.6) +
          Math.sin(theta * 11 + i * 3.7) * 3.6 +
          Math.sin(theta * 21 + i * 1.9) * 1.9 +
          Math.sin(theta * 39 + i * 2.7) * 0.95 +
          Math.cos(theta - 4.15) * (14 - i * 2.1);
        const y = 247 + i * 14 + ridge;
        c.lineTo(x, y);
      }
      c.lineTo(800, 340);
      c.closePath();
      c.fill();

      // Atmospheric mist separating each mountain plane
      c.fillStyle = wash(
        c,
        262 + i * 11,
        46,
        'rgba(255, 166, 122, 0)',
        i < 2 ? 'rgba(255, 174, 124, 0.22)' : 'rgba(218, 120, 126, 0.14)',
      );
      c.fillRect(0, 262 + i * 11, 800, 46);
    }
  });

  // Layer 3: Harbor water base (static gradient + soft horizon reflection bed)
  const water = paint(800, 150, (c) => {
    c.fillStyle = wash(c, 0, 145, '#e87974', '#9d4f7a', '#352659', '#161638', '#0d0e26');
    c.fillRect(0, 0, 800, 150);
    glow(c, 552, 4, 120, '#ff9d5cd8');
    glow(c, 552, 16, 68, '#ffd485bb');
    for (let i = 0; i < 2800; i++) {
      const x = rand() * 800;
      const y = 2 + rand() * 134;
      const dist = Math.abs(x - 552);
      const inSunPath = dist < rand() * (18 + y * 0.56);
      c.fillStyle = inSunPath
        ? 'rgba(255, 224, 144, 0.62)'
        : i % 3 === 0
          ? 'rgba(255, 160, 126, 0.28)'
          : 'rgba(56, 39, 92, 0.36)';
      c.fillRect(x, y, 1.5 + rand() * (y + 12) * 0.22, 0.4 + rand() * 0.8);
    }
    // Crisp sunlit horizon shoreline shimmer
    c.fillStyle = 'rgba(255, 228, 176, 0.35)';
    c.fillRect(0, 0, 800, 1.2);
  });

  function blocks(
    c: C,
    startX: number,
    endX: number,
    base: number,
    h: number,
    w: number,
    ink: string,
    lit: string,
    reflectWater = false,
  ) {
    let x = startX;
    while (x < endX) {
      const width = w * (0.45 + rand() * 0.95);
      const height = h * (0.18 + rand() ** 1.85);
      const y = base - height;
      c.fillStyle = ink;
      c.fillRect(x, y, width, height + 1);
      // Penthouse / mechanical roof cap
      if (rand() < 0.72) {
        c.fillRect(x + width * 0.24, y - width * 0.19, width * 0.52, width * 0.21);
      }
      // Rooftop mast
      if (rand() < 0.34) {
        line(
          c,
          x + width * 0.58,
          y,
          x + width * 0.58,
          y - height * 0.3,
          ink,
          Math.min(1.1, width * 0.1),
        );
      }
      // Sunset rim highlight on sun-facing edge (right side on left half, left side on right half)
      const rimOnRight = x % 800 < 540;
      c.fillStyle = lit;
      c.fillRect(rimOnRight ? x + width - width * 0.12 : x, y, width * 0.12, height);

      // Lit window clusters
      for (let u = x + 1.8; u < x + width - 2; u += 3.1) {
        for (let v = y + 3; v < base - 2; v += 4.2) {
          if (rand() < 0.52) continue;
          c.fillStyle =
            rand() > 0.32 ? 'rgba(255, 200, 130, 0.82)' : 'rgba(255, 146, 158, 0.68)';
          c.fillRect(u, v, 1.4, 1.05);
        }
      }

      // Soft vertical water reflection beneath shoreline towers
      if (reflectWater && height > 14) {
        const reflH = Math.min(28, height * 0.45);
        const refl = c.createLinearGradient(0, base, 0, base + reflH);
        refl.addColorStop(0, 'rgba(18, 16, 44, 0.34)');
        refl.addColorStop(1, 'rgba(18, 16, 44, 0)');
        c.fillStyle = refl;
        c.fillRect(x, base, width, reflH);
      }
      x += width + 0.5;
    }
  }

  function crane(c: C, x: number, base: number, scale: number, ink: string) {
    c.save();
    c.translate(x, base);
    c.scale(scale, scale);
    c.fillStyle = ink;
    line(c, -10, 0, -4, -52, ink, 2.2);
    line(c, 10, 0, 4, -52, ink, 2.2);
    line(c, -7, -26, 7, -26, ink, 1.6);
    line(c, -28, -48, 36, -56, ink, 2.2);
    line(c, 0, -64, 34, -56, ink, 1.1);
    line(c, 0, -64, -26, -48, ink, 1.1);
    line(c, 22, -54, 22, -32, ink, 0.9);
    c.fillRect(-26, -50, 9, 4);
    c.restore();
  }

  // Layer 4: Seamless 1600px wide iconic harbor skyline & suspension bridge (NO mirror artifacts!)
  const farHarbor = paint(1600, 450, (c) => {
    blocks(c, 0, 1600, 306, 17, 6, '#763b63', '#ec7f79', true);
    blocks(c, 0, 455, 318, 38, 11, '#4b2a5b', '#b55072', true);
    blocks(c, 655, 1145, 319, 42, 11, '#4d2b5d', '#c35574', true);
    blocks(c, 1260, 1600, 317, 36, 11, '#492959', '#ad4c6f', true);

    // Primary landmark suspension bridge (centered around x=540 so title screen frames it under the sun)
    const bridgeInk = '#3f224b';
    c.fillStyle = bridgeInk;
    c.fillRect(362, 299, 408, 3.2);
    for (const bx of [455, 625]) {
      c.fillRect(bx - 2.2, 265, 4.4, 52);
      c.fillRect(bx - 5, 276, 10, 2);
      c.fillRect(bx - 5, 289, 10, 2);
      for (const s of [-1, 1]) {
        for (let i = 0; i <= 85; i += 0.75) {
          const y = 267 + 30 * (1 - (1 - i / 85) ** 2);
          c.fillRect(bx + s * i, y, 1.05, 1.05);
          if (i % 6 === 0) line(c, bx + s * i, y, bx + s * i, 299, '#5e325b', 0.55);
        }
      }
      glow(c, bx, 265, 5, '#ffd07ecc');
      c.fillStyle = '#fff5d6';
      c.fillRect(bx - 1, 264, 2, 1.4);
    }
    // Bridge deck road lamps
    for (let i = 0; i < 58; i++) {
      c.fillStyle = i % 3 === 0 ? '#ffe4aa' : '#ffb873';
      c.fillRect(368 + i * 6.8, 298, 1.4, 0.9);
    }

    // Primary radio lattice tower at x=710
    const tower = '#47234d';
    for (const s of [-1, 1]) {
      line(c, 710, 197, 710 + s * 13, 296, tower, 2);
      for (let i = 0; i < 10; i++) {
        line(c, 710 + s * i, 203 + i * 9, 710 - s * (i + 1), 212 + i * 9, tower, 0.85);
      }
    }
    c.fillStyle = tower;
    c.fillRect(703, 235, 14, 5);
    c.fillRect(707, 213, 6, 4);
    line(c, 710, 177, 710, 210, tower, 1.25);

    // Second unique panorama section (x = 800..1600): harbor cranes, breakwater & lighthouse
    crane(c, 920, 314, 0.85, '#462655');
    crane(c, 995, 316, 1.0, '#412350');
    crane(c, 1345, 315, 0.9, '#442552');

    // Distant port communications spire at x=1188
    for (const s of [-1, 1]) {
      line(c, 1188, 224, 1188 + s * 9, 310, '#452450', 1.7);
      for (let i = 0; i < 8; i++) {
        line(c, 1188 + s * i * 0.85, 230 + i * 9.5, 1188 - s * (i + 1) * 0.85, 239 + i * 9.5, '#452450', 0.7);
      }
    }
    line(c, 1188, 214, 1188, 230, '#452450', 1.2);

    // Harbor headland lighthouse silhouette at x=1448
    c.fillStyle = '#3f234c';
    c.beginPath();
    c.moveTo(1442, 315);
    c.lineTo(1445, 248);
    c.lineTo(1451, 248);
    c.lineTo(1454, 315);
    c.closePath();
    c.fill();
    c.fillRect(1443, 245, 10, 3);
    c.fillRect(1446, 241, 4, 4);
  });

  // Layer 5: Seamless 1600px mid-ground city skyline (deeper silhouettes, faster parallax)
  const nearCity = paint(1600, 450, (c) => {
    blocks(c, 0, 392, 358, 66, 17, '#261e47', '#89406b');
    blocks(c, 704, 1060, 352, 58, 16, '#2a1f4b', '#9e456c');
    blocks(c, 1210, 1600, 355, 62, 17, '#271e48', '#8c416a');

    blocks(c, 0, 348, 428, 86, 24, '#151532', '#442b58');
    blocks(c, 368, 458, 418, 48, 18, '#1d1739', '#4a2e59');
    blocks(c, 656, 945, 418, 72, 22, '#171532', '#47284b');
    blocks(c, 1120, 1480, 422, 76, 23, '#151531', '#422954');
  });

  // Title screen foreground rooftop silhouette
  const roof = paint(800, 450, (c) => {
    const ink = '#0c0c22';
    c.fillStyle = ink;
    c.fillRect(0, 400, 800, 50);
    for (let x = 0; x <= 800; x += 24) c.fillRect(x, 380, 1.5, 21);
    c.fillRect(0, 379, 800, 2);
    // Subtle sunset rim catchlight on top railing
    c.fillStyle = 'rgba(255, 180, 120, 0.22)';
    c.fillRect(0, 378.4, 800, 0.8);
    c.fillStyle = ink;
    c.fillRect(0, 389, 800, 1);
    c.fillRect(0, 372, 292, 40);
    c.fillRect(700, 359, 112, 52);

    for (const [x, y] of [
      [36, 208],
      [758, 258],
      [318, 330],
    ]) {
      c.fillRect(x, y, 4, 410 - y);
      for (let k = 0; k < 2; k++) {
        c.fillRect(x - 15, y + 6 + k * 14, 34, 2);
        for (let i = -1; i <= 1; i++) c.fillRect(x + i * 13, y + 2 + k * 14, 2, 4);
      }
      c.fillRect(x - 5, y + 31, 7, 17);
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(x + 15, y + 6 + i * 5);
        c.quadraticCurveTo(x + 110, y + 64 + i * 9, x + 282, y + 10 + i * 12);
        c.strokeStyle = ink;
        c.lineWidth = 0.75;
        c.stroke();
      }
    }
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(755, 264 + i * 5);
      c.quadraticCurveTo(548, 451 + i * 7, 318, 346 + i * 4);
      c.strokeStyle = ink;
      c.lineWidth = 0.65;
      c.stroke();
    }
  });

  // Subtle photographic film grain (fine, restrained)
  const grain = paint(800, 450, (c) => {
    const pixels = c.createImageData(1600, 900);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = rand() > 0.5 ? 255 : 0;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
      pixels.data[i + 3] = rand() * 11;
    }
    c.putImageData(pixels, 0, 0);
  });

  // Upgraded heavy architectural steel harbor viaduct (in-flight ground plane)
  const viaduct = paint(800, 50, (c) => {
    // Upper sun-catching steel flange
    c.fillStyle = wash(c, 0, 50, '#ffbf73', '#61384c', '#12162e', '#17162c');
    c.fillRect(0, 0, 800, 50);

    // Crisp sunset specular deck edge (clear ground collision plane)
    c.fillStyle = '#ffd59c';
    c.fillRect(0, 0, 800, 1.3);
    c.fillStyle = '#141328';
    c.fillRect(0, 2, 800, 48);

    // Recessed deck groove & secondary copper-steel rail
    c.fillStyle = '#996a53';
    c.fillRect(0, 6.2, 800, 1.1);
    c.fillStyle = '#090a18';
    c.fillRect(0, 7.3, 800, 2.2);

    for (let x = 0; x < 800; x += 100) {
      // Brushed armor bay
      c.fillStyle = wash(c, 10, 40, '#2e3048', '#111427', '#1c1d32');
      c.fillRect(x + 1.5, 10, 97, 40);

      // Vertical bay expansion seam + micro-rivets
      c.fillStyle = '#090b17';
      c.fillRect(x, 10, 1.8, 40);
      c.fillStyle = '#4e5270';
      c.fillRect(x + 2, 10, 0.8, 40);

      // Recessed dark steel structural diagonals with crisp beveled edges
      for (const side of [-1, 1]) {
        line(c, x + 50, 50, x + 50 + side * 42, 12, '#090b18', 8.5);
        line(c, x + 50, 48, x + 50 + side * 42, 10, '#5a5a76', 1.1);
        line(c, x + 50 + side * 9, 17, x + 50 + side * 24, 17, '#0d0f1d', 2.2);
        // Precision rivet dots
        c.fillStyle = '#6d6f8e';
        c.fillRect(x + 50 + side * 37, 13, 1.4, 1.4);
        c.fillRect(x + 50 + side * 41, 44, 1.4, 1.4);
      }

      // Deck runner marker lamp casting warm light pool across the steel top
      glow(c, x + 50, 3.5, 25, '#ff7d38b8');
      glow(c, x + 50, 4, 10, '#ffcf86d4');
      c.fillStyle = '#fff0cb';
      c.fillRect(x + 44, 2.8, 12, 1.7);
      // Subtle downward vertical light reflection on central gusset
      const bounce = c.createLinearGradient(0, 9, 0, 26);
      bounce.addColorStop(0, 'rgba(255, 168, 92, 0.25)');
      bounce.addColorStop(1, 'rgba(255, 168, 92, 0)');
      c.fillStyle = bounce;
      c.fillRect(x + 43, 9, 14, 17);
    }
  });

  return { sky, clouds, mountains, water, farHarbor, nearCity, roof, grain, viaduct, stars, beacons };
}

let art: ReturnType<typeof harbor>;

function drawSeamless(c: C, img: HTMLCanvasElement, logicalW: number, logicalH: number, y: number, offset: number) {
  const shift = ((offset % logicalW) + logicalW) % logicalW;
  c.drawImage(img, -shift, y, logicalW, logicalH);
  if (shift > 0) {
    c.drawImage(img, logicalW - shift, y, logicalW, logicalH);
  }
}

export class Background {
  private distance = 0;
  private t = 0;

  update(dt: number, speed: number) {
    this.t += dt;
    this.distance += dt * speed * 60;
  }

  render(c: C, top?: string, bottom?: string, menu = false, reducedMotion = false) {
    art ??= harbor();
    const animT = reducedMotion ? 0 : this.t;

    c.save();
    // 0. Sky & sun
    c.drawImage(art.sky, 0, 0, 800, 450);

    // Subtle animated high-altitude star twinkle
    for (const s of art.stars) {
      const pulse = 0.45 + 0.55 * Math.sin(animT * 2.2 + s.phase);
      c.fillStyle = `rgba(255, 250, 232, ${(pulse * (s.bright ? 0.85 : 0.5)).toFixed(2)})`;
      c.fillRect(s.x, s.y, s.r, s.r);
      if (s.bright && pulse > 0.65) {
        c.strokeStyle = `rgba(255, 244, 212, ${((pulse - 0.65) * 1.4).toFixed(2)})`;
        c.lineWidth = 0.6;
        c.beginPath();
        c.moveTo(s.x - 2.6, s.y + s.r * 0.5);
        c.lineTo(s.x + 2.6 + s.r, s.y + s.r * 0.5);
        c.moveTo(s.x + s.r * 0.5, s.y - 2.6);
        c.lineTo(s.x + s.r * 0.5, s.y + 2.6 + s.r);
        c.stroke();
      }
    }

    // 1. Slow drifting twilight clouds
    const cloudOffset = menu ? animT * 3.2 : this.distance * 0.026 + animT * 2.5;
    drawSeamless(c, art.clouds, 800, 300, 0, cloudOffset);

    // 2. Distant misty mountain ridges
    const mountainOffset = menu ? 0 : this.distance * 0.055;
    drawSeamless(c, art.mountains, 800, 340, 0, mountainOffset);

    // 3. Shimmering harbor water
    c.drawImage(art.water, 0, 305, 800, 145);

    // Living solar reflection ribbons dancing on the water
    for (let i = 1; i < 52; i++) {
      const wave = Math.sin(i * 1.7 + animT * 2.8);
      const alpha = 0.34 + 0.42 * (wave * 0.5 + 0.5);
      const y = 307 + i * 1.45;
      const spread = Math.sin(i * 3.1 + animT * 0.7) * (8 + i * 0.95);
      const w = 3.5 + i * 0.24 + wave * 1.8;
      c.fillStyle =
        i % 4 === 0
          ? `rgba(255, 250, 210, ${alpha.toFixed(2)})`
          : `rgba(255, 224, 152, ${(alpha * 0.85).toFixed(2)})`;
      c.fillRect(552 + spread - w / 2, y, Math.max(1.5, w), 0.95);
    }

    // 4. Far harbor skyline & unique suspension bridge (1600px seamless)
    const farOffset = menu ? 0 : this.distance * 0.11;
    drawSeamless(c, art.farHarbor, 1600, 450, 0, farOffset);

    // Live pulsing aviation obstruction beacons on bridge & radio towers
    const farShift = ((farOffset % 1600) + 1600) % 1600;
    for (const b of art.beacons) {
      let bx = b.x - farShift;
      if (bx < -20) bx += 1600;
      if (bx < -10 || bx > 810) continue;
      const pulse = 0.55 + 0.45 * Math.sin(animT * 3.1 + b.phase);
      c.save();
      c.globalAlpha = pulse;
      glow(c, bx, b.y, 6.5, b.color + 'cc');
      c.fillStyle = '#fff5ea';
      c.fillRect(bx - 0.8, b.y - 0.8, 1.6, 1.6);
      c.restore();
    }

    // 5. Near harbor city silhouettes (1600px seamless)
    const nearOffset = menu ? 0 : this.distance * 0.22;
    drawSeamless(c, art.nearCity, 1600, 450, 0, nearOffset);

    if (!menu) {
      // Nuanced level atmosphere grading that preserves twilight contrast
      if (top && bottom) {
        c.save();
        c.globalCompositeOperation = 'soft-light';
        c.globalAlpha = 0.22;
        c.fillStyle = wash(c, 0, 400, top, bottom);
        c.fillRect(0, 0, 800, 400);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 0.08;
        c.fillStyle = wash(c, 0, 400, top, bottom);
        c.fillRect(0, 0, 800, 400);
        c.restore();
      }
      // Subtle horizon atmospheric mist & lower shadow anchor
      c.fillStyle = wash(c, 340, 62, 'rgba(13, 12, 34, 0)', 'rgba(13, 12, 34, 0.34)');
      c.fillRect(0, 340, 800, 62);
      // 6. Foreground steel viaduct deck (1:1 world scroll)
      drawSeamless(c, art.viaduct, 800, 50, 400, this.distance);
    } else {
      c.drawImage(art.roof, 0, 0, 800, 450);
      // Clean cinematic readability scrim on the title/button side
      const shade = c.createLinearGradient(0, 0, 480, 70);
      shade.addColorStop(0, 'rgba(9, 10, 32, 0.84)');
      shade.addColorStop(0.54, 'rgba(16, 13, 36, 0.56)');
      shade.addColorStop(1, 'rgba(32, 14, 38, 0)');
      c.fillStyle = shade;
      c.fillRect(0, 0, 800, 450);

      c.fillStyle = wash(c, 336, 114, 'rgba(11, 10, 30, 0)', 'rgba(10, 10, 28, 0.88)');
      c.fillRect(0, 336, 800, 114);
    }

    // Restrained cinema vignette (frames the world without darkening the flight corridor)
    const vig = c.createRadialGradient(400, 215, 250, 400, 225, 515);
    vig.addColorStop(0, 'rgba(8, 8, 22, 0)');
    vig.addColorStop(1, menu ? 'rgba(7, 7, 22, 0.42)' : 'rgba(7, 7, 22, 0.24)');
    c.fillStyle = vig;
    c.fillRect(0, 0, 800, 450);

    // Fine photographic grain
    c.drawImage(art.grain, 0, 0, 800, 450);

    // Subtle drifting warm harbor motes (kept calm and below the main corridor)
    if (!reducedMotion) {
      for (let i = 0; i < 26; i++) {
        const speedX = 7 + (i % 4) * 3.5;
        const x = ((i * 197 - animT * speedX) % 800 + 800) % 800;
        const y = 368 - (i % 7) * 24 + Math.sin(animT * 1.3 + i) * 7;
        const alpha = 0.42 + 0.4 * Math.sin(animT * 2.5 + i * 1.7);
        c.save();
        c.globalAlpha = alpha;
        glow(c, x, y, 3.2, '#ff8d4999');
        c.fillStyle = '#ffe5aa';
        c.fillRect(x - 0.6, y - 0.5, 1.3, 1.0);
        c.restore();
      }
    }

    c.restore();
  }
}
