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
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function paint(draw: (c: C) => void) {
  const el = document.createElement('canvas');
  el.width = 1600;
  el.height = 900;
  const c = el.getContext('2d')!;
  c.scale(2, 2);
  draw(c);
  return el;
}
// Deterministic so each piece of the shoreline keeps its identity across runs.
function harbor() {
  let seed = 37;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function cloud(c: C, x: number, y: number, w: number, h: number, color: string, edge: string) {
    c.save();
    c.translate(x, y);
    c.rotate(-0.074);
    for (let i = 0; i < 130; i++) {
      const a = rand() * 2 - 1,
        b = (1 - a * a) * (0.3 + rand() * 0.7),
        r = w * (0.02 + rand() * 0.27);
      const cy = -b * h * (0.38 + 0.45 * Math.sin(a * 6) + 0.22 * Math.sin(a * 17));
      c.fillStyle = i < 22 ? edge : color;
      c.beginPath();
      c.ellipse(w * a, cy + (i < 22 ? h * 0.24 : 0), r, 0.4 + rand() * h * 0.24, 0, 0, tau);
      c.fill();
    }
    c.restore();
  }
  const sky = paint((c) => {
    c.fillStyle = wash(c, 0, 315, '#171942', '#553879', '#bd5686', '#ff8267', '#ffca77');
    c.fillRect(0, 0, 800, 450);
    glow(c, 553, 209, 289, '#ff853ba8');
    for (let i = 0; i < 390; i++) {
      const x = rand() * 800,
        y = rand() * 164,
        r = rand() ** 4 + 0.15;
      c.fillStyle = '#fff6ed99';
      c.fillRect(x, y, r, r);
      if (i % 35 === 0) {
        glow(c, x, y, 5, '#fff6e97f');
        line(c, x - 2, y, x + 2, y, '#fffedfaa', 0.5);
        line(c, x, y - 2, x, y + 2, '#fffedfaa', 0.5);
      }
    }
    cloud(c, 680, 34, 166, 17, '#32245488', '#cc589777');
    cloud(c, 175, 62, 272, 24, '#30245bab', '#b8529488');
    cloud(c, 813, 103, 160, 21, '#784078', '#ff8f7988');
    cloud(c, 107, 145, 261, 37, '#59316c', '#ea628d');
    cloud(c, 352, 126, 96, 6, '#a34780aa', '#ff9887');
    cloud(c, 736, 173, 106, 9, '#eb6875', '#ffc278');
    for (let i = 0; i < 45; i++) {
      const x = rand() * 820,
        y = rand() * 135 + 108;
      line(c, x, y, x + rand() * 80, y - 2, '#ffb18b55', 0.25 + rand());
    }
    glow(c, 552, 209, 168, '#ffb950eb');
    glow(c, 552, 209, 105, '#ffcc63cc');
    c.fillStyle = wash(c, 116, 181, '#fffde1', '#fff0ad', '#ffb553');
    c.beginPath();
    c.arc(552, 209, 91, 0, tau);
    c.fill();
    for (let i = 0; i < 10; i++) {
      const x = rand() * 200 + 430,
        y = 246 + rand() * 40;
      line(c, x, y, x + rand() * 100, y - 0.9, '#ff9c6688', rand() * 1.6);
    }
    cloud(c, 780, 230, 167, 13, '#fd9262', '#ffc679');
    cloud(c, 227, 225, 240, 17, '#d15779', '#fd9072');
  });
  const water = paint((c) => {
    for (let i = 0; i < 4; i++) {
      c.fillStyle = ['#df7272', '#b85572', '#814071', '#583561'][i];
      c.beginPath();
      c.moveTo(0, 330);
      let noise = 0;
      for (let x = 0; x <= 800; x++) {
        noise = noise * 0.94 + (rand() - 0.5) * 3;
        const y =
          252 +
          13 * i +
          Math.sin(x * 0.028 + 2 * i) * 9 +
          Math.sin(x * 0.078 + i) * 3 +
          noise +
          28 * Math.cos((x - 532) * 0.012) -
          Math.max(0, x - 670) * 0.31;
        c.lineTo(x, y);
      }
      c.lineTo(800, 330);
      c.fill();
    }
    c.fillStyle = wash(c, 305, 118, '#e47173', '#804477', '#282450', '#161739');
    c.fillRect(0, 305, 800, 145);
    glow(c, 551, 307, 85, '#ff9455cc');
    for (let i = 0; i < 3700; i++) {
      const x = rand() * 800,
        y = 306 + rand() * 130;
      c.fillStyle =
        Math.abs(x - 550) < rand() * (18 + (y - 302) * 0.57)
          ? '#ffda86bb'
          : i % 2
            ? '#ff9c7955'
            : '#47316566';
      c.fillRect(x, y, rand() * (y - 290) * 0.25, 0.35 + rand() * 0.9);
    }
  });
  function blocks(
    c: C,
    x: number,
    end: number,
    base: number,
    h: number,
    w: number,
    ink: string,
    lit: string,
  ) {
    for (; x < end;) {
      const width = w * (0.4 + rand()),
        height = h * (0.15 + rand() ** 2),
        y = base - height;
      c.fillStyle = ink;
      c.fillRect(x, y, width, height + 1);
      c.fillRect(x + width * 0.28, y - width * 0.2, width * 0.5, width * 0.22);
      if (rand() < 0.38)
        line(
          c,
          x + width * 0.6,
          y,
          x + width * 0.6,
          y - height * 0.34,
          ink,
          Math.min(1, width * 0.12),
        );
      c.fillStyle = lit;
      c.fillRect(x, y, width * 0.15, height);
      for (let u = x + 1; u < x + width - 1; u += 3) {
        for (let v = y + 2; v < base; v += 4) {
          if (rand() < 0.48) continue;
          c.fillStyle = rand() > 0.5 ? '#ffbd78cc' : '#f5849099';
          c.fillRect(u, v, 1.4, 1);
        }
      }
      x += width + 0.2;
    }
  }
  const city = paint((c) => {
    blocks(c, 0, 800, 305, 15, 5, '#763960', '#e97a76');
    blocks(c, 0, 470, 317, 38, 11, '#472857', '#a7476a');
    blocks(c, 660, 820, 320, 43, 11, '#502b5c', '#cb5574');
    // A radio tower, its lattice and beacon.
    const tower = '#4b254c';
    for (const s of [-1, 1]) {
      line(c, 710, 197, 710 + s * 13, 292, tower, 2);
      for (let i = 0; i < 10; i++)
        line(c, 710 + s * i, 203 + i * 9, 710 - s * (i + 1), 212 + i * 9, tower, 0.8);
    }
    c.fillStyle = tower;
    c.fillRect(703, 235, 14, 5);
    c.fillRect(707, 213, 6, 4);
    line(c, 710, 178, 710, 210, tower, 1.2);
    glow(c, 710, 178, 5, '#ff5e4fee');
    c.fillStyle = 'white';
    c.fillRect(709.4, 177, 1.2, 1.5);
    c.fillStyle = '#43254b';
    c.fillRect(364, 299, 405, 3);
    for (const x of [455, 625]) {
      c.fillRect(x - 2, 266, 4, 49);
      for (const s of [-1, 1]) {
        for (let i = 0; i <= 85; i += 0.75) {
          const y = 268 + 29 * (1 - (1 - i / 85) ** 2);
          c.fillRect(x + s * i, y, 1, 1);
          if (i % 6 === 0) line(c, x + s * i, y, x + s * i, 299, '#572e56', 0.5);
        }
      }
      glow(c, x, 266, 4, '#ffca77');
      c.fillStyle = '#fff';
      c.fillRect(x - 1, 265, 2, 1);
    }
    for (let i = 0; i < 58; i++) {
      c.fillStyle = '#ffc17e';
      c.fillRect(370 + i * 6, 298, 1.3, 0.8);
    }
    blocks(c, 0, 397, 355, 65, 17, '#282048', '#843e68');
    blocks(c, 709, 825, 349, 56, 16, '#2d204d', '#aa4769');
    blocks(c, 0, 354, 425, 86, 24, '#161633', '#402855');
    blocks(c, 370, 460, 416, 50, 18, '#1e1839', '#482c56');
    blocks(c, 656, 820, 412, 72, 21, '#191733', '#482545');
  });
  const roof = paint((c) => {
    const ink = '#0d0d24';
    c.fillStyle = ink;
    c.fillRect(0, 400, 800, 50);
    for (let x = 0; x <= 800; x += 24) c.fillRect(x, 380, 1.5, 21);
    c.fillRect(0, 379, 800, 2);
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
      c.lineWidth = 0.65;
      c.stroke();
    }
  });
  const grain = paint((c) => {
    const pixels = c.createImageData(1600, 900);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = rand() > 0.5 ? 255 : 0;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
      pixels.data[i + 3] = rand() * 16;
    }
    c.putImageData(pixels, 0, 0);
  });
  const viaduct = paint((c) => {
    c.fillStyle = wash(c, 400, 50, '#ffb260', '#512d43', '#10152b', '#18162c');
    c.fillRect(0, 400, 800, 50);
    c.fillStyle = '#161329';
    c.fillRect(0, 402, 800, 48);
    c.fillStyle = '#88604c';
    c.fillRect(0, 406, 800, 1);
    for (let x = 0; x < 800; x += 100) {
      c.fillStyle = wash(c, 410, 40, '#343449', '#101325', '#202134');
      c.fillRect(x + 1, 410, 98, 40);
      for (const side of [-1, 1]) {
        line(c, x + 50, 450, x + 50 + side * 42, 412, '#0b0d1b', 8);
        line(c, x + 50, 448, x + 50 + side * 42, 410, '#565268', 1);
        line(c, x + 50 + side * 9, 417, x + 50 + side * 24, 417, '#10111c', 2);
      }
      glow(c, x + 50, 404, 22, '#ff7736aa');
      c.fillStyle = '#ffd9a4';
      c.fillRect(x + 44, 403, 12, 1.6);
    }
  });
  return { sky, water, city, roof, grain, viaduct };
}
let art: ReturnType<typeof harbor>;
export class Background {
  private distance = 0;
  private t = 0;
  update(dt: number, speed: number) {
    this.t += dt;
    this.distance += dt * speed * 60;
  }
  render(c: C, top?: string, bottom?: string, menu = false) {
    art ??= harbor();
    const tile = (img: HTMLCanvasElement, k: number) => {
      const offset = menu ? 0 : (this.distance * k) % 1600;
      const first = Math.floor(offset / 800);
      for (let i = first; i <= first + 1; i++) {
        c.save();
        c.translate(i * 800 - offset + (i % 2) * 800, 0);
        if (i % 2) c.scale(-1, 1);
        c.drawImage(img, -0.4, 0, 800.8, 450);
        c.restore();
      }
    };
    c.save();
    c.drawImage(art.sky, 0, 0, 800, 450);
    c.drawImage(art.water, 0, 0, 800, 450);
    for (let i = 1; i < 55; i++) {
      c.fillStyle = 'rgba(255,240,173,' + (0.4 + 0.39 * Math.sin(i + this.t * 3)) + ')';
      c.fillRect(550 + Math.sin(i * 3) * i, 305 + i * 1.35, 2 + i * 0.17, 0.9);
    }
    tile(art.city, 0.124);
    if (!menu) {
      c.globalAlpha = 0.28;
      c.fillStyle = wash(c, 0, 390, top ?? '#151136', bottom ?? '#fa765f');
      c.fillRect(0, 0, 800, 400);
      c.globalAlpha = 1;
      tile(art.viaduct, 1);
    } else {
      c.drawImage(art.roof, 0, 0, 800, 450);
      const shade = c.createLinearGradient(0, 0, 470, 60);
      shade.addColorStop(0, '#0b0b26e0');
      shade.addColorStop(0.55, '#15102799');
      shade.addColorStop(1, '#280f2800');
      c.fillStyle = shade;
      c.fillRect(0, 0, 800, 450);
    }
    c.fillStyle = wash(c, 335, 115, '#0e0c2500', menu ? '#0d0c25dd' : '#0d0c2555');
    c.fillRect(0, 335, 800, 115);
    c.drawImage(art.grain, 0, 0, 800, 450);
    for (let i = 0; i < 32; i++) {
      const x = (i * 197 + this.t * 9) % 800,
        y = 362 - (i % 7) * 23 + Math.sin(this.t + i) * 8;
      glow(c, x, y, 3, '#ff854799');
      c.fillStyle = '#ffd993bb';
      c.fillRect(x, y, 1.4, 1);
    }
    c.restore();
  }
}
