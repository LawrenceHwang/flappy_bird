import { createSentinel, sentinelSize } from './sentinel';
import * as T from 'three';
import type { BirdSkin } from '../utils/types';

// Orthographic flight models. Only the bird needs a live draw every frame.
// Bake stationary models at double resolution to keep scrolling inexpensive.
const sphere = new T.SphereGeometry(1, 36, 24);
const materials = new Map<string, T.Material>();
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
) {
  let mat = materials.get(color);
  if (!mat) {
    mat = new T.MeshPhongMaterial({ color, specular: 0x161219, shininess: 20 });
    materials.set(color, mat);
  }
  const m = new T.Mesh(geo, mat);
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
  const strap = new T.Mesh(
    new T.TorusGeometry(32, 3.1, 16, 64),
    new T.MeshPhongMaterial({ color: '#492532' }),
  );
  strap.rotation.x = Math.PI / 2;
  const harness = new T.Group();
  harness.rotation.z = 0.51;
  harness.position.set(-6, 10, 0);
  harness.add(strap);
  frame.add(harness);
  const lensMat = new T.MeshPhongMaterial({
    color: ember ? '#19bfd1' : '#ff7429',
    specular: '#ffedc7',
    shininess: 18,
  });
  const goldMat = new T.MeshPhongMaterial({ color: '#f9a43f', specular: '#ffebae', shininess: 12 });
  for (const side of [-1, 1]) {
    const lens = new T.Group();
    lenses.push(lens);
    frame.add(lens);
    lens.position.set(16, 25, side * 15);
    lens.rotation.set(-side * 0.79, side * 0.52, 0, 'YXZ');
    function ring(radius: number, thickness: number, z: number, mat: T.Material) {
      const mesh = new T.Mesh(new T.TorusGeometry(radius, thickness, 12, 48), mat);
      mesh.position.z = z;
      lens.add(mesh);
    }
    ring(13, 3.4, 0, strap.material);
    ring(12, 2.1, 2.8, goldMat);
    const glass = new T.Mesh(sphere, lensMat);
    glass.scale.set(11, 11, 5);
    glass.position.z = 3;
    lens.add(glass);
    piece(lens, ember ? '#07465f' : '#7b2734', 0, -2, 5, 10, 8, 3);
    piece(lens, '#fff4d4', -3, 4, 7.6, 4.3, 1.1, 0.65).rotation.z = 0.5;
    piece(lens, '#ffcf89', 5, -5, 7.3, 2.6, 0.65, 0.6).rotation.z = 0.57;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      piece(lens, '#88402b', 12 * Math.cos(a), 12 * Math.sin(a), 4.8, 0.72);
    }
    const clasp = new T.Group();
    frame.add(clasp);
    clasp.position.set(-12, 7, side * 32);
    piece(clasp, '#f7a94c', 0, 0, 0, 5.9, 5.9, 2);
    piece(clasp, '#432339', 0, 0, side * 1.2, 4.3, 4.3, 2);
    piece(clasp, '#ffd58a', 0, 0, side * 3, 1.9, 1.9, 1);
  }
  const bridge = piece(frame, '#eca445', 21, 31, 0, 2.4, 2.3, 8);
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
  const n = 28;
  const geometry = new T.PlaneGeometry(1, 1, n, 2);
  const p = geometry.attributes.position;
  const fabric = new T.Mesh(
    geometry,
    new T.MeshPhongMaterial({ color, side: T.DoubleSide, specular: 0x321411 }),
  );
  fabric.frustumCulled = false;
  root.add(fabric);
  return (time: number, bank: number) => {
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const phase = 6.8 * u - 7 * time + side * 0.61;
      const y = -10 + u * (Math.sin(phase) * 6 - 12 + side * 7 + bank * 12);
      for (let j = 0; j < 3; j++) {
        const k = j * (n + 1) + i;
        const width = (5 + 2 * u) * (1 + 0.22 * Math.cos(phase));
        p.setXYZ(
          k,
          -10 - (side === 1 ? 103 : 85) * u + (j === 1 ? 7 * u ** 8 : 0),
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
  const root = new T.Group(),
    back = ember ? '#70202e' : '#191a39',
    blue = ember ? '#bd351b' : '#233767',
    light = ember ? '#ff8037' : '#545995';
  const gold = '#ffb43c',
    red = ember ? '#26baba' : '#f02725';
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
    piece(parent, color, x, y, z, 1, 1, 1, geo).rotation.z = angle;
  }
  const lowerGoggles = goggles(root, ember);
  const ribbons = [scarf(root, red, 1), scarf(root, ember ? '#126779' : '#a31325', -1)];
  feather(root, back, -14, -6, -7, 66, 10, 0.26, 5);
  feather(root, blue, -16, -4, -4, 78, 10, 0.03, 5);
  piece(root, back, -4, 0, 0, 43, 31, 31);
  piece(root, '#f6dfc0', 5, -8, 6, 35, 25, 28);
  // Head, cheek patch, metallic bill and swept crown.
  piece(root, blue, 12, 13, 0, 34, 31, 31);
  feather(root, blue, 14, 32, 0, 51, 9, -0.11, 10);
  feather(root, back, 12, 26, 3, 55, 9, 0.06, 9);
  const eyes: T.Group[] = [],
    wings: T.Group[] = [];
  for (const side of [-1, 1]) {
    const eye = new T.Group();
    root.add(eye);
    eye.position.set(27, 15, side * 25);
    eye.rotation.y = side * 0.51;
    eyes.push(eye);
    piece(eye, back, -2, 0, 0, 15, 12, 5);
    piece(eye, gold, 2, 1, side * 4, 6.8, 7.4, 2);
    piece(eye, '#100e21', 3, 2, side * 5, 4.8, 5.7, 2);
    piece(eye, '#fffdec', 4.6, 4.5, side * 7, 1.65);
    feather(eye, light, 12, 5, side * 6, 36, 3.5, -0.28, 1);
    feather(eye, '#ffe4b6', 11, -5, side * 6, 27, 3.8, 0.15, 3);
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
        92 - 8 * i,
        10 + i * 0.3,
        -0.47 + i * 0.1,
        23 - i * 4,
      );
    }
    feather(wing, blue, 4, -2, side * 11, 60, 14, -0.32, 16);
    feather(wing, light, 0, 4, side * 19, 52, 4, -0.45, 4);
    feather(wing, ember ? '#ffb326' : '#9090ce', -3, 2, side * 20, 31, 1.7, -0.21, 3);
    piece(wing, blue, -12, 2, side * 10, 20, 12, 8).rotation.z = -0.35;
    for (let j = 0; j < 3; j++) {
      feather(
        wing,
        ember ? '#75fff2' : '#ffbe54',
        -6 - j * 3,
        6 - j * 3,
        side * 21,
        26 - j * 4,
        1.65,
        -0.49,
        1,
      );
    }
  }
  const bill = new T.ConeGeometry(8, 21, 16);
  piece(root, gold, 48, 8, 0, 1, 1, 1, bill).rotation.z = -1.72;
  piece(root, '#a64222', 45, 4, 0, 10, 3, 6);
  piece(root, red, 10, -7, 2, 34, 8, 34).rotation.z = -0.16;
  piece(root, ember ? '#45e8ce' : '#ff5134', 10, -3, 2, 33, 4, 33).rotation.z = -0.16;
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
    const key = new T.DirectionalLight(0xfff4dd, 2.25),
      rim = new T.DirectionalLight(0xff924b, 5.6);
    key.position.set(4, 7, 4);
    rim.position.set(-3, 4, -5);
    this.scene.add(new T.HemisphereLight(0xbfbaff, 0xc18099, 1.7), key, rim);
    this.pipe = this.bake(createSentinel(), sentinelSize.width, sentinelSize.height);
  }
  draw(model: T.Group, w: number, h: number, density: number, base = 0) {
    const { renderer, scene, camera } = this;
    if (renderer.domElement.width !== w * density || renderer.domElement.height !== h * density)
      renderer.setSize(w * density, h * density, false);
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
    ctx.drawImage(
      this.draw(b.root, 252, 252, size > 100 ? 2 : 1),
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
