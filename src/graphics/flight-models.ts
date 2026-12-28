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

function swift(ember: boolean) {
  const root = new T.Group(),
    back = ember ? '#70202e' : '#191a39',
    blue = ember ? '#bb3621' : '#2c345f',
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
  feather(root, back, -14, -6, -7, 66, 10, 0.26, 5);
  feather(root, blue, -16, -4, -4, 78, 10, 0.03, 5);
  piece(root, back, -4, 0, 0, 43, 31, 31);
  piece(root, '#f6dfc0', 5, -8, 6, 35, 25, 28);
  // Head, cheek patch, metallic bill and swept crown.
  piece(root, blue, 12, 13, 0, 34, 31, 31);
  feather(root, blue, 14, 32, 0, 51, 9, -0.11, 10);
  feather(root, back, 12, 26, 3, 55, 9, 0.06, 9);
  const eyes: T.Group[] = [],
    wings: T.Group[] = [],
    tails: T.Group[] = [];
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
    const tail = new T.Group();
    root.add(tail);
    tails.push(tail);
    tail.position.set(-15, -10, 26);
    feather(
      tail,
      side === 1 ? red : ember ? '#13707d' : '#b41229',
      0,
      0,
      side * 2,
      side === 1 ? 99 : 87,
      5,
      side * 0.08,
      side * 12,
    );
  }
  const bill = new T.ConeGeometry(8, 21, 16);
  piece(root, gold, 48, 8, 0, 1, 1, 1, bill).rotation.z = -1.72;
  piece(root, '#a64222', 45, 4, 0, 10, 3, 6);
  piece(root, red, 10, -7, 2, 34, 8, 34).rotation.z = -0.16;
  piece(root, ember ? '#45e8ce' : '#ff5134', 10, -3, 2, 33, 4, 33).rotation.z = -0.16;
  piece(root, red, -10, -8, 30, 8, 7, 6);
  return {
    root,
    pose(t: number, flap: number, yaw: number, pitch: number, dead: boolean) {
      root.rotation.set(-0.08, yaw, pitch, 'ZXY');
      const blink = dead ? 0.09 : 1 - 0.94 * Math.max(0, 1 - Math.abs((t % 4) - 3.7) * 10);
      eyes.forEach((e) => (e.scale.y = blink));
      wings.forEach((w, i) => {
        w.rotation.z = flap * 0.89 + (i ? 0 : -0.35);
        w.rotation.x = (i ? 1 : -1) * flap * 0.4;
      });
      tails.forEach((w, i) => (w.rotation.z = 0.1 * Math.sin(t * 6 + i) + 0.07));
    },
  };
}
function pillar() {
  const g = new T.Group();
  const box = new T.BoxGeometry(2, 2, 2);
  const band = (color: string, y: number, w: number, h: number) =>
    piece(g, color, 0, y, 0, w, h, w, box);
  band('#272741', 213, 30, 190);
  for (let i = -2; i <= 2; i++)
    piece(g, '#414368', i * 12, 210, 30, 2, 190, 2, box).rotation.y = 0.4;
  for (let y = 45; y < 400; y += 64) {
    band('#17192f', y, 31, 4);
    band('#7c6385', y + 4, 31, 1);
  }
  for (const side of [-1, 1]) {
    piece(g, side === 1 ? '#a45d6b' : '#594372', side * 29, 210, 31, 1, 190, 1, box);
  }
  band('#19192f', 13, 38, 12);
  band('#ff6436', 4, 38, 3);
  band('#ffd493', 3, 38, 1);
  band('#685979', 23, 38, 2);
  for (let i = -2; i <= 2; i++)
    piece(g, '#ee9859', i * 13, 14, 39, 3, 4, 0.5, box).rotation.z = -0.52;
  return g;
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
    this.pipe = this.bake(pillar(), 80, 400);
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
  ) {
    const b = this.birds[skin];
    b.pose(time, flap, yaw, pitch, dead);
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
