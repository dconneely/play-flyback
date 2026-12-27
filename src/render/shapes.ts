/**
 * Shapes shared by the bedroom's models. A model's origin is the middle of its front edge at the
 * bottom. It extends back towards negative z, and distances back from the front are called `s`.
 */

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { rgb } from "./material.ts";

export type Paint = (c: CanvasRenderingContext2D, w: number, h: number) => void;

/** A texture drawn on a canvas. `crisp` keeps its pixels square. */
export function painted(w: number, h: number, paint: Paint, crisp = false): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w);
  canvas.height = Math.round(h);
  paint(canvas.getContext("2d")!, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 8;
  if (crisp) texture.magFilter = THREE.NearestFilter;
  return texture;
}

export function fill(
  c: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

export function write(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = "left",
  style = "bold",
): void {
  c.font = `${style} ${size}px "Helvetica Neue", Arial, sans-serif`;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillStyle = color;
  c.fillText(text, x, y);
}

export const matt = (color: number, roughness = 0.75) =>
  new THREE.MeshStandardMaterial({ color: rgb(color), roughness });

export const mapped = (map: THREE.Texture, roughness = 0.8) =>
  new THREE.MeshStandardMaterial({ map, roughness });

export function put<T extends THREE.Object3D>(
  parent: THREE.Object3D,
  child: T,
  x = 0,
  y = 0,
  z = 0,
): T {
  child.position.set(x, y, z);
  parent.add(child);
  return child;
}

export function block(
  w: number,
  h: number,
  d: number,
  material: THREE.Material | THREE.Material[],
  radius = 0.05,
): THREE.Mesh {
  const r = Math.min(radius, w / 2.1, h / 2.1, d / 2.1);
  return new THREE.Mesh(rounded(w, h, d, r), material);
}

/** A box with rounded edges. Small ones have one bevel, and smooth shading hides the difference. */
function rounded(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const turns = r > 0.2 ? 3 : 1;
  const n = turns * 2 + 1;
  const geometry = new THREE.BoxGeometry(1, 1, 1, n, n, n);
  const { position, normal, uv } = geometry.attributes;
  const inner = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  const out = new THREE.Vector3();
  const at = new THREE.Vector3();
  // A step from -n to n across the box, as an angle round the edge that it is nearest.
  const lean = (v: number) => {
    const step = Math.round(Math.abs(v) * 2 * n);
    return Math.sign(v) * Math.tan((((step - 1) / 2 / turns) * Math.PI) / 4);
  };
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position as THREE.BufferAttribute, i);
    out.set(lean(at.x), lean(at.y), lean(at.z)).normalize();
    normal.setXYZ(i, out.x, out.y, out.z);
    const x = Math.sign(at.x) * inner.x + out.x * r;
    const y = Math.sign(at.y) * inner.y + out.y * r;
    const z = Math.sign(at.z) * inner.z + out.z * r;
    position.setXYZ(i, x, y, z);
    // Faces come in the order right, left, top, bottom, front, back.
    const face = Math.floor(i / (n + 1) ** 2);
    const u = face === 0 ? -z / d : face === 1 ? z / d : face === 5 ? -x / w : x / w;
    const v = face === 2 ? -z / d : face === 3 ? z / d : y / h;
    uv.setXY(i, u + 0.5, v + 0.5);
  }
  return geometry;
}

export function disc(radius: number, height: number, material: THREE.Material, top = radius) {
  return new THREE.Mesh(new THREE.CylinderGeometry(top, radius, height, 28), material);
}

/** A case of one cross-section from side to side, given as distances back and heights. */
export function wedge(
  w: number,
  outline: [s: number, y: number][],
  material: THREE.Material,
  bevel = 0.06,
): THREE.Mesh {
  const shape = new THREE.Shape(outline.map(([s, y]) => new THREE.Vector2(s, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: w - bevel * 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
  });
  geometry.rotateY(Math.PI / 2).translate(-w / 2 + bevel, 0, 0);
  return new THREE.Mesh(geometry, material);
}

/** Narrows a case from side to side, by an amount on each side that depends on the height. */
export function narrowed(mesh: THREE.Mesh, inset: (y: number) => number): THREE.Mesh {
  const at = mesh.geometry.attributes.position;
  for (let i = 0; i < at.count; i++) {
    at.setX(i, at.getX(i) - Math.sign(at.getX(i)) * inset(at.getY(i)));
  }
  mesh.geometry.computeVertexNormals();
  return mesh;
}

/** A box that is smaller at the back. The origin is the middle of its front. */
export function funnel(
  [w, h]: [number, number],
  [backW, backH]: [number, number],
  d: number,
  material: THREE.Material,
): THREE.Mesh {
  const geometry = new THREE.BoxGeometry(w, h, d).translate(0, 0, -d / 2);
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i++) {
    if (at.getZ(i) > -d / 2) continue;
    at.setXY(i, (at.getX(i) * backW) / w, (at.getY(i) * backH) / h);
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

/**
 * The top of a case that narrows as it rises, with sharp edges. It is given as distances back,
 * heights and half widths, from the front to the back. There is a material for each strip across
 * it, and one for its two sides.
 */
export function hipped(
  outline: [s: number, y: number, half: number][],
  strips: THREE.Material[],
  sides: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const facet = (corners: [number, number, number][], material: THREE.Material) => {
    const points = corners.slice(2).flatMap((c, i) => [corners[0], corners[i + 1], c]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(points.length * 2, 2));
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, material));
  };
  outline.slice(1).forEach(([s1, y1, half1], i) => {
    const [s0, y0, half0] = outline[i];
    const front: [number, number, number][] = [
      [-half0, y0, -s0],
      [half0, y0, -s0],
    ];
    facet([...front, [half1, y1, -s1], [-half1, y1, -s1]], strips[i]);
  });
  facet(
    outline.map(([s, y, half]) => [-half, y, -s]),
    sides,
  );
  facet(outline.map(([s, y, half]): [number, number, number] => [half, y, -s]).reverse(), sides);
  return group;
}

/** Draws a rectangle with rounded corners. Its bottom edge can sag. */
function roundedRect(
  path: THREE.Path,
  w: number,
  h: number,
  r: number,
  cx = 0,
  cy = 0,
  sag = 0,
): void {
  const [x0, x1, y0, y1] = [cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2];
  path.moveTo(x0 + r, y0);
  if (sag) path.quadraticCurveTo(cx, y0 - sag * 2, x1 - r, y0);
  else path.lineTo(x1 - r, y0);
  path.quadraticCurveTo(x1, y0, x1, y0 + r).lineTo(x1, y1 - r);
  path.quadraticCurveTo(x1, y1, x1 - r, y1).lineTo(x0 + r, y1);
  path.quadraticCurveTo(x0, y1, x0, y1 - r).lineTo(x0, y0 + r);
  path.quadraticCurveTo(x0, y0, x0 + r, y0);
}

/** The front of a monitor, with a hole for the tube. The origin is the middle of its front. */
export function bezel(
  [w, h, d]: [number, number, number],
  hole: { w: number; h: number; x: number; y: number; corner: number },
  material: THREE.Material,
  bevel = 0.16,
  sag = 0,
): THREE.Mesh {
  const shape = new THREE.Shape();
  roundedRect(shape, w, h, 0.3, 0, 0, sag);
  const gap = new THREE.Path();
  roundedRect(gap, hole.w, hole.h, hole.corner, hole.x, hole.y);
  shape.holes.push(gap);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: d - bevel * 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
  });
  geometry.translate(0, 0, bevel - d);
  return new THREE.Mesh(geometry, material);
}

/** A flat case with rounded corners, seen from above. */
export function slab(
  w: number,
  d: number,
  h: number,
  corner: number,
  material: THREE.Material,
  bevel = 0.08,
): THREE.Mesh {
  const shape = new THREE.Shape();
  roundedRect(shape, w, d, corner);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: h - bevel * 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
  });
  geometry.rotateX(-Math.PI / 2).translate(0, bevel, 0);
  return new THREE.Mesh(geometry, material);
}

/** A soft thing that nearly fills a box: 2 is an ellipsoid, and more is squarer. */
export function puff(
  w: number,
  h: number,
  d: number,
  power: number,
  material: THREE.Material,
): THREE.Mesh {
  const size = Math.max(w, h, d);
  const [around, down] = size > 3 ? [40, 28] : size > 1 ? [24, 16] : [14, 10];
  const geometry = new THREE.SphereGeometry(1, around, down);
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const length =
      (Math.abs(x) ** power + Math.abs(y) ** power + Math.abs(z) ** power) ** (1 / power);
    at.setXYZ(i, ((x / length) * w) / 2, ((y / length) * h) / 2, ((z / length) * d) / 2);
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

/** A box whose top is smaller than its base by `taper` on every side. */
function tapered(w: number, h: number, d: number, taper: number): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i++) {
    if (at.getY(i) < h / 2) continue;
    at.setX(i, at.getX(i) - Math.sign(at.getX(i)) * taper);
    at.setZ(i, at.getZ(i) - Math.sign(at.getZ(i)) * taper);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A picture lying on a surface, with its top edge at the back. */
export function decal(w: number, d: number, scale: number, paint: Paint): THREE.Mesh {
  const material = new THREE.MeshStandardMaterial({
    map: painted(w * scale, d * scale, paint),
    roughness: 0.6,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), material);
}

/** A sloping surface: x is across it, y is out of it, and z runs from the back edge forward. */
export function slope(
  parent: THREE.Object3D,
  front: [s: number, y: number],
  back: [s: number, y: number],
): { top: THREE.Group; length: number } {
  const [rise, run] = [back[1] - front[1], back[0] - front[0]];
  const top = put(parent, new THREE.Group(), 0, back[1], -back[0]);
  top.rotation.x = Math.atan2(rise, run);
  return { top, length: Math.hypot(rise, run) };
}

/** A key's legend, its width in ordinary keys, and which of the colours it has. */
export type Key = [legend: string, width?: number, tone?: number];

export interface Keys {
  rows: { indent: number; keys: Key[] }[];
  /** The size of the whole block. */
  width: number;
  depth: number;
  height: number;
  tones: number[];
  ink: string;
  /** The colour of the gap that the keys stand in, which follows the ends of the rows. */
  well?: string;
}

/** Keycaps with legends. The origin is the middle of the back edge. */
export function keyboard({ rows, width, depth, height, tones, ink, well }: Keys): THREE.Group {
  const group = new THREE.Group();
  const units = Math.max(
    ...rows.map((r) => r.indent + r.keys.reduce((sum, [, w = 1]) => sum + w, 0)),
  );
  const unit = width / units;
  const pitch = depth / rows.length;
  const byWidth = new Map<number, { x: number; z: number; tone: number }[]>();
  const legends: { text: string; x: number; row: number; w: number }[] = [];
  rows.forEach(({ indent, keys }, row) => {
    let left = indent;
    for (const [text, w = 1, tone = 0] of keys) {
      const x = left + w / 2;
      left += w;
      const list = byWidth.get(w) ?? [];
      list.push({ x: x * unit - width / 2, z: (row + 0.5) * pitch, tone });
      byWidth.set(w, list);
      legends.push({ text, x, row, w });
    }
  });
  const matrix = new THREE.Matrix4();
  for (const [w, list] of byWidth) {
    const taper = Math.min(unit, pitch) * 0.12;
    const geometry = tapered(w * unit - unit * 0.07, height, pitch * 0.93, taper);
    const mesh = new THREE.InstancedMesh(geometry, matt(0xffffff, 0.55), list.length);
    list.forEach(({ x, z, tone }, i) => {
      mesh.setMatrixAt(i, matrix.makeTranslation(x, 0, z));
      mesh.setColorAt(i, rgb(tones[tone]));
    });
    group.add(mesh);
  }
  if (well) {
    // The atlas repeats a picture's last GAP pixels around it, so those are left clear.
    const [edge, margin] = [0.04, 0.24];
    const gap = decal(width + margin * 2, depth + margin * 2, 60, (c) => {
      c.scale(60, 60);
      c.translate(margin - edge, margin - edge);
      rows.forEach(({ indent, keys }, row) => {
        const wide = keys.reduce((sum, [, w = 1]) => sum + w, 0) * unit;
        fill(c, well, indent * unit, row * pitch, wide + edge * 2, pitch + edge * 2);
      });
    });
    put(group, gap, 0, 0, depth / 2);
  }
  const scale = 72;
  const sheet = decal(width, depth, (scale * units) / width, (c, _w, h) => {
    const deep = h / rows.length;
    for (const { text, x, row, w } of legends) {
      const size = text.length === 1 ? 34 : Math.min(20, (w * scale * 1.05) / text.length);
      write(c, text, x * scale, (row + 0.48) * deep, size, ink, "center");
    }
  });
  put(group, sheet, 0, height + 0.004, depth / 2);
  return group;
}

/** The bulging face of a picture tube, facing forward. The corners can be rounded. */
export function glass(
  w: number,
  h: number,
  bulge: number,
  material: THREE.Material,
  round = false,
): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(w, h, 24, 18);
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const [x, y] = [(at.getX(i) / w) * 2, (at.getY(i) / h) * 2];
    const far = Math.max(Math.abs(x), Math.abs(y));
    const inset = round && far > 0 ? far / (Math.abs(x) ** 7 + Math.abs(y) ** 7) ** (1 / 7) : 1;
    at.setXYZ(
      i,
      at.getX(i) * inset * Math.sqrt(1 - 0.09 * y * y),
      at.getY(i) * inset * Math.sqrt(1 - 0.09 * x * x),
      bulge * (1 - (x * x + y * y) / 2),
    );
    // Rounding the corners cuts the picture, and does not squeeze it.
    if (round) geometry.attributes.uv.setXY(i, at.getX(i) / w + 0.5, at.getY(i) / h + 0.5);
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

/** The pictures on a scene's parts, gathered into one so that the parts can be drawn together. */
class Atlas {
  readonly texture: THREE.CanvasTexture;
  private readonly places = new Map<THREE.Texture, [x: number, y: number, w: number, h: number]>();
  private readonly height: number;

  constructor(textures: Iterable<THREE.Texture>) {
    const images = [...textures].map((t) => ({ t, image: t.image as HTMLCanvasElement }));
    images.sort((a, b) => b.image.height - a.image.height);
    // Rows of pictures, tallest first, after a white square for the parts that have none.
    let [x, y, row] = [32, 0, 32];
    for (const { t, image } of images) {
      if (x + image.width + GAP * 2 > ATLAS_WIDTH) [x, y, row] = [0, y + row, 0];
      this.places.set(t, [x + GAP, y + GAP, image.width, image.height]);
      x += image.width + GAP * 2;
      row = Math.max(row, image.height + GAP * 2);
    }
    this.height = y + row;
    this.texture = painted(ATLAS_WIDTH, this.height, (c) => {
      fill(c, "#ffffff", 0, 0, 32, 32);
      for (const [t, [px, py, w, h]] of this.places) {
        // Its edges are drawn out into the gap, or its neighbours would show at a distance.
        const image = t.image as HTMLCanvasElement;
        for (const [dx, dy] of EDGES) c.drawImage(image, px + dx * GAP, py + dy * GAP, w, h);
        c.clearRect(px, py, w, h);
        c.drawImage(image, px, py);
      }
    });
  }

  /** Changes a point on a picture to the same point on the atlas. */
  move(uv: THREE.BufferAttribute, map: THREE.Texture | null): void {
    const [x, y, w, h] = (map && this.places.get(map)) ?? [16, 16, 0, 0];
    for (let i = 0; i < uv.count; i++) {
      const [u, v] = [uv.getX(i), uv.getY(i)];
      uv.setXY(i, (x + u * w) / ATLAS_WIDTH, 1 - (y + (1 - v) * h) / this.height);
    }
  }
}

const ATLAS_WIDTH = 4096;
const GAP = 8;
const EDGES = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];

/** One material's part of a mesh, in the place of the mesh, or of one of its instances. */
interface Piece {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
}

function pieces(mesh: THREE.Mesh): Piece[] {
  const materials = [mesh.material].flat() as THREE.MeshStandardMaterial[];
  const source = mesh.geometry as THREE.BufferGeometry;
  const placed = (matrix: THREE.Matrix4, color?: THREE.Color): Piece[] =>
    materials.map((material, m) => {
      const geometry = source.clone().applyMatrix4(matrix);
      const { position } = geometry.attributes;
      if (!geometry.index) {
        geometry.setIndex(Array.from({ length: position.count }, (_, i) => i));
      }
      if (Array.isArray(mesh.material)) {
        const all = [...geometry.index!.array];
        const own = source.groups.filter((g) => g.materialIndex === m);
        geometry.setIndex(own.flatMap((g) => all.slice(g.start, g.start + g.count)));
      }
      geometry.clearGroups();
      const tint = material.color.clone().multiply(color ?? new THREE.Color(1, 1, 1));
      const colors = new Float32Array(position.count * 3);
      for (let i = 0; i < position.count; i++) tint.toArray(colors, i * 3);
      geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      return { geometry, material };
    });
  if (!(mesh instanceof THREE.InstancedMesh)) return placed(mesh.matrixWorld);
  return Array.from({ length: mesh.count }, (_, i) => {
    const [matrix, color] = [new THREE.Matrix4(), new THREE.Color(1, 1, 1)];
    mesh.getMatrixAt(i, matrix);
    if (mesh.instanceColor) mesh.getColorAt(i, color);
    return placed(matrix.premultiply(mesh.matrixWorld), color);
  }).flat();
}

/**
 * Joins parts that never move into a few meshes with one picture between them. The room has
 * hundreds of parts, and drawing each on its own takes most of the time of a frame.
 */
export function bake(roots: THREE.Object3D[]): THREE.Group {
  const group = new THREE.Group();
  const done: Piece[] = [];
  for (const root of roots) {
    root.updateWorldMatrix(true, true);
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const materials = [o.material].flat() as THREE.Material[];
      if (materials.every((m) => m instanceof THREE.MeshStandardMaterial && m.side === 0)) {
        done.push(...pieces(o));
        return;
      }
      // The few that are seen from both sides are kept as they are.
      const kept = o.clone(false);
      o.matrixWorld.decompose(kept.position, kept.quaternion, kept.scale);
      group.add(kept);
    });
  }
  const atlas = new Atlas(new Set(done.flatMap(({ material }) => material.map ?? [])));
  const lists = new Map<string, THREE.BufferGeometry[]>();
  for (const { geometry, material } of done) {
    atlas.move(geometry.attributes.uv as THREE.BufferAttribute, material.map);
    const key = material.transparent
      ? "print"
      : (Math.round(material.roughness * 5) / 5).toFixed(1);
    const list = lists.get(key) ?? [];
    list.push(geometry);
    lists.set(key, list);
  }
  for (const [key, list] of lists) {
    const print = key === "print";
    const material = new THREE.MeshStandardMaterial({
      map: atlas.texture,
      vertexColors: true,
      roughness: print ? 0.6 : Number(key),
      ...(print && { transparent: true, depthWrite: false, polygonOffset: true }),
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    mesh.castShadow = !print;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

export function cable(points: [number, number, number][], radius: number, color = 0x141210) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(
    new THREE.TubeGeometry(curve, points.length * 10, radius, 7),
    matt(color, 0.5),
  );
}

/** A repeatable random sequence, so that the room is the same on every visit. */
export function dice(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
}
