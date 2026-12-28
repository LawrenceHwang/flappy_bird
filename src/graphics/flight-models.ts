import { createSentinel, sentinelSize } from './sentinel';
import * as T from 'three';
import type { BirdSkin } from '../utils/types';

// Orthographic flight models. Only the bird needs a live draw every frame.
// Bake stationary models at double resolution to keep scrolling inexpensive.
const sphere = new T.SphereGeometry(1, 36, 24);
type Finish = 'plumage' | 'metal' | 'glass' | 'leather' | 'beak' | 'eye' | 'glow';
const materials = new Map<string, T.Material>();

function materialFor(color: string, finish: Finish): T.Material {
  const key = `${finish}:${color}`;
  let mat = materials.get(key);
  if (mat) return mat;

  switch (finish) {
    case 'metal':
      mat = new T.MeshPhongMaterial({
        color,
        specular: 0xfff0c4,
        shininess: 96,
        emissive: 0x1e0e04,
      });
      break;
    case 'glass':
      mat = new T.MeshPhongMaterial({
        color,
        specular: 0xffffff,
        shininess: 145,
        emissive: new T.Color(color).multiplyScalar(0.24),
      });
      break;
    case 'leather':
      mat = new T.MeshPhongMaterial({
        color,
        specular: 0x3b222a,
        shininess: 16,
      });
      break;
    case 'beak':
      mat = new T.MeshPhongMaterial({
        color,
        specular: 0xffe6ba,
        shininess: 68,
        emissive: 0x1c0b03,
      });
      break;
    case 'eye':
      mat = new T.MeshPhongMaterial({
        color,
        specular: 0xffffff,
        shininess: 160,
      });
      break;
    case 'glow':
      mat = new T.MeshBasicMaterial({ color });
      break;
    default:
      mat = new T.MeshPhongMaterial({
        color,
        specular: 0x262033,
        shininess: 26,
      });
      break;
  }

  materials.set(key, mat);
  return mat;
}

function piece(
  parent: T.Object3D,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  d = w,
  geo: T.BufferGeometry = sphere,
  finish: Finish = 'plumage',
) {
  const m = new T.Mesh(geo, materialFor(color, finish));
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  parent.add(m);
  return m;
}

// Hand-built flight goggles. The lens and its two rims share a tilted axis.
function goggles(root: T.Group, ember: boolean) {
  const frame = new T.Group();
  const lenses: T.Group[] = [];
  frame.position.set(12, 13, 0);
  root.add(frame);

  const strapMat = materialFor('#492432', 'leather');
  const goldMat = materialFor('#f9aa44', 'metal');
  const bronzeMat = materialFor('#9c4c31', 'metal');
  const lensMat = materialFor(ember ? '#16c8dc' : '#ff7226', 'glass');

  const strap = new T.Mesh(new T.TorusGeometry(32, 3.1, 16, 64), strapMat);
  strap.rotation.x = Math.PI / 2;
  const harness = new T.Group();
  harness.rotation.z = 0.51;
  harness.position.set(-6, 10, 0);
  harness.add(strap);
  frame.add(harness);

  for (const side of [-1, 1]) {
    const lens = new T.Group();
    lenses.push(lens);
    frame.add(lens);
    lens.position.set(16, 25, side * 15);
    lens.rotation.set(-side * 0.79, side * 0.52, 0, 'YXZ');

    function ring(radius: number, thickness: number, z: number, mat: T.Material) {
      const mesh = new T.Mesh(new T.TorusGeometry(radius, thickness, 14, 52), mat);
      mesh.position.z = z;
      lens.add(mesh);
    }

    ring(13.2, 3.4, 0, strapMat);
    ring(12.2, 2.2, 2.8, goldMat);
    ring(10.8, 0.7, 4.1, bronzeMat);

    const glass = new T.Mesh(sphere, lensMat);
    glass.scale.set(11, 11, 5.2);
    glass.position.z = 3;
    lens.add(glass);

    // Rich inner depth reflection + crisp sunset optical speculars
    piece(lens, ember ? '#063d54' : '#702030', 0, -2.2, 5.1, 9.8, 7.6, 2.8, sphere, 'glass');
    piece(lens, '#fff8e2', -3.1, 4.1, 7.8, 4.4, 1.15, 0.6, sphere, 'glow').rotation.z = 0.5;
    piece(lens, '#ffd491', 4.8, -4.8, 7.4, 2.5, 0.65, 0.55, sphere, 'glow').rotation.z = 0.57;

    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      piece(lens, '#7d3a27', 12.1 * Math.cos(a), 12.1 * Math.sin(a), 4.9, 0.76, 0.76, 0.76, sphere, 'metal');
    }

    const clasp = new T.Group();
    frame.add(clasp);
    clasp.position.set(-12, 7, side * 32);
    piece(clasp, '#f7ae4f', 0, 0, 0, 6.0, 6.0, 2.1, sphere, 'metal');
    piece(clasp, '#3d2035', 0, 0, side * 1.2, 4.2, 4.2, 2, sphere, 'leather');
    piece(clasp, '#ffe09c', 0, 0, side * 3, 2.0, 2.0, 1.1, sphere, 'metal');
  }

  const bridge = piece(frame, '#f0a947', 21, 31, 0, 2.5, 2.3, 8, sphere, 'metal');

  return (down: number) => {
    harness.rotation.z = 0.51 - 0.57 * down;
    harness.position.set(-6 + down * 6, 10 - down * 6, 0);
    bridge.position.set(21 + 15 * down, 31 - 26 * down, 0);
    bridge.scale.z = 8 + 11 * down;
    lenses.forEach((lens, i) => {
      const side = i ? 1 : -1;
      lens.position.set(
        16 + 3 * down + 4 * Math.sin(Math.PI * down),
        25 - 22 * down,
        side * (15 + 12 * down),
      );
      lens.rotation.x = -side * (0.79 - 0.72 * down);
    });
  };
}

// A ribbon runs along the slipstream. Distant folds lag behind the knot.
function scarf(root: T.Group, color: string, side: number) {
  const n = 30;
  const geometry = new T.PlaneGeometry(1, 1, n, 2);
  const p = geometry.attributes.position;
  const fabric = new T.Mesh(
    geometry,
    new T.MeshPhongMaterial({
      color,
      side: T.DoubleSide,
      specular: 0x261012,
      shininess: 9,
    }),
  );
  fabric.frustumCulled = false;
  root.add(fabric);

  return (time: number, bank: number) => {
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const phase = 6.9 * u - 7.2 * time + side * 0.65;
      const flutter = Math.sin(phase) * (5.5 + 1.8 * u) + Math.sin(phase * 1.9) * 1.1 * u;
      const y = -10 + u * (flutter - 12 + side * 7 + bank * 12);
      for (let j = 0; j < 3; j++) {
        const k = j * (n + 1) + i;
        const width = (5.1 + 2.1 * u) * (1 + 0.2 * Math.cos(phase));
        p.setXYZ(
          k,
          -10 - (side === 1 ? 105 : 87) * u + (j === 1 ? 8 * u ** 7 : 0),
          y + (j - 1) * width,
          30 - 18 * u + side * 3 + Math.cos(phase) * u * 4 - (j - 1) ** 2,
        );
      }
    }
    p.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}

function swift(ember: boolean) {
  const root = new T.Group();
  const back = ember ? '#6d1d2d' : '#17193a';
  const blue = ember ? '#c4361a' : '#243a6e';
  const light = ember ? '#ff8438' : '#5b62a6';
  const gold = '#ffb840';
  const red = ember ? '#22c2c2' : '#f02b28';

  // Sweep a tapered feather from the shoulder toward its tip.
  function feather(
    parent: T.Group,
    color: string,
    x: number,
    y: number,
    z: number,
    length: number,
    width: number,
    angle: number,
    curve: number,
  ) {
    const geo = new T.SphereGeometry(1, 36, 24);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = (1 + p.getX(i)) * 0.5;
      p.setXYZ(
        i,
        -u * length,
        p.getY(i) * width * (1.35 - u) + curve * u * u,
        p.getZ(i) * width * 0.42,
      );
    }
    geo.computeVertexNormals();
    piece(parent, color, x, y, z, 1, 1, 1, geo, 'plumage').rotation.z = angle;
  }

  const lowerGoggles = goggles(root, ember);
  const ribbons = [scarf(root, red, 1), scarf(root, ember ? '#106276' : '#9e1326', -1)];

  // Swept aerodynamic tail plumage
  feather(root, back, -14, -6, -7, 68, 10, 0.26, 5);
  feather(root, blue, -16, -4, -4, 80, 10, 0.03, 5);

  // Sculpted torso and warm cream breast
  piece(root, back, -4, 0, 0, 43, 31, 31);
  piece(root, '#f9e6c9', 5, -8, 6, 35, 25, 28);

  // Head, cheek patch, sculpted bill and swept crown crest
  piece(root, blue, 12, 13, 0, 34, 31, 31);
  feather(root, blue, 14, 32, 0, 52, 9, -0.11, 10);
  feather(root, back, 12, 26, 3, 56, 9, 0.06, 9);

  const eyes: T.Group[] = [];
  const wings: T.Group[] = [];
  for (const side of [-1, 1]) {
    const eye = new T.Group();
    root.add(eye);
    eye.position.set(27, 15, side * 25);
    eye.rotation.y = side * 0.51;
    eyes.push(eye);

    // Expressive hero eye with luminous amber iris and twin catchlights
    piece(eye, back, -2, 0, 0, 15, 12, 5);
    piece(eye, '#ffcb56', 2, 1, side * 4, 7.1, 7.7, 2, sphere, 'eye');
    piece(eye, '#0d0b1e', 3, 2, side * 5.1, 4.9, 5.8, 2, sphere, 'eye');
    piece(eye, '#fffef4', 4.7, 4.6, side * 7.2, 1.85, 1.85, 1.4, sphere, 'glow');
    piece(eye, '#ffe3a8', 1.2, -1.6, side * 6.9, 0.9, 0.9, 0.8, sphere, 'glow');

    feather(eye, light, 12, 5, side * 6, 36, 3.5, -0.28, 1);
    feather(eye, '#ffe8be', 11, -5, side * 6, 27, 3.8, 0.15, 3);

    const wing = new T.Group();
    wings.push(wing);
    root.add(wing);
    wing.position.set(-6, 0, side * 28);
    wing.rotation.y = side * 0.14;
    for (let i = 5; i >= 0; i--) {
      feather(
        wing,
        i === 0 ? light : i % 2 ? back : blue,
        0,
        -i,
        side * (7 - i),
        93 - 8 * i,
        10 + i * 0.3,
        -0.47 + i * 0.1,
        23 - i * 4,
      );
    }
    feather(wing, blue, 4, -2, side * 11, 60, 14, -0.32, 16);
    feather(wing, light, 0, 4, side * 19, 52, 4, -0.45, 4);
    feather(wing, ember ? '#ffb930' : '#9aa0dc', -3, 2, side * 20, 31, 1.7, -0.21, 3);
    piece(wing, blue, -12, 2, side * 10, 20, 12, 8).rotation.z = -0.35;
    for (let j = 0; j < 3; j++) {
      feather(
        wing,
        ember ? '#7cfff5' : '#ffc55e',
        -6 - j * 3,
        6 - j * 3,
        side * 21,
        26 - j * 4,
        1.7,
        -0.49,
        1,
      );
    }
  }

  // Sculpted beak with crisp highlight
  const bill = new T.ConeGeometry(8, 21.5, 18);
  piece(root, gold, 48, 8, 0, 1, 1, 1, bill, 'beak').rotation.z = -1.72;
  piece(root, '#a84322', 45, 4, 0, 10, 3, 6, sphere, 'beak');

  // Wrapped pilot scarf collar & knot
  piece(root, red, 10, -7, 2, 34, 8, 34).rotation.z = -0.16;
  piece(root, ember ? '#4ff0d8' : '#ff5a3a', 10, -3, 2, 33, 4, 33).rotation.z = -0.16;
  piece(root, red, -10, -8, 30, 8, 7, 6);

  return {
    root,
    pose(
      t: number,
      flap: number,
      yaw: number,
      pitch: number,
      dead: boolean,
      flourish: number,
      visor: number,
    ) {
      lowerGoggles(visor);
      root.rotation.set(-0.08 + flourish * 0.31, yaw - flourish * 0.28, pitch, 'ZXY');
      const blink = dead ? 0.09 : 1 - 0.94 * Math.max(0, 1 - Math.abs((t % 4) - 3.7) * 10);
      eyes.forEach((e) => (e.scale.y = blink));
      wings.forEach((w, i) => {
        w.rotation.z = flap * 0.8 + (i ? 0 : -0.35) - flourish * 0.37;
        w.rotation.x = (i ? 1 : -1) * flap * 0.4;
      });
      for (const deform of ribbons) deform(t, pitch);
    },
  };
}

class Studio {
  renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  scene = new T.Scene();
  camera = new T.OrthographicCamera(-80, 80, 80, -80, 1, 1200);
  birds = { default: swift(false), bee: swift(true) };
  pipe: HTMLCanvasElement;

  constructor() {
    this.camera.position.z = 600;
    // Cinema 3-point sunset harbor lighting: warm key, crisp golden rim, cool twilight zenith fill
    const hemi = new T.HemisphereLight(0xc2c0ff, 0xc77e94, 1.65);
    const key = new T.DirectionalLight(0xfff5e0, 2.35);
    key.position.set(4.5, 7, 5);
    const rim = new T.DirectionalLight(0xff8e42, 6.2);
    rim.position.set(-3.2, 4.2, -5.2);
    const kicker = new T.DirectionalLight(0x88b4ff, 1.15);
    kicker.position.set(-5, -4, 3);
    this.scene.add(hemi, key, rim, kicker);
    this.pipe = this.bake(createSentinel(), sentinelSize.width, sentinelSize.height);
  }

  draw(model: T.Group, w: number, h: number, density: number, base = 0) {
    const { renderer, scene, camera } = this;
    const pw = Math.round(w * density);
    const ph = Math.round(h * density);
    if (renderer.domElement.width !== pw || renderer.domElement.height !== ph) {
      renderer.setSize(pw, ph, false);
    }
    camera.left = -w / 2;
    camera.right = w / 2;
    camera.top = h / 2 + base;
    camera.bottom = base - h / 2;
    camera.updateProjectionMatrix();
    scene.add(model);
    renderer.render(scene, camera);
    scene.remove(model);
    return renderer.domElement;
  }

  bake(model: T.Group, w: number, h: number) {
    const tile = document.createElement('canvas');
    tile.width = w * 2;
    tile.height = h * 2;
    tile.getContext('2d')!.drawImage(this.draw(model, w, h, 2, h / 2), 0, 0);
    return tile;
  }

  bird(
    ctx: CanvasRenderingContext2D,
    skin: BirdSkin,
    size: number,
    time: number,
    flap: number,
    yaw: number,
    pitch: number,
    dead = false,
    flourish = 0,
    visor = 0,
  ) {
    const b = this.birds[skin];
    b.pose(time, flap, yaw, pitch, dead, flourish, visor);
    const density = size > 100 ? 2 : 1.5;
    ctx.drawImage(
      this.draw(b.root, 252, 252, density),
      -size / 2,
      -size / 2,
      size,
      size,
    );
  }
}

let instance: Studio;
export function studio() {
  return (instance ??= new Studio());
}
