import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Dyes = Partial<Record<'roof' | 'wall' | 'wood' | 'cloth' | 'paint' | 'leaf' | 'metal', THREE.ColorRepresentation>>;

export interface Placement {
  name: string;
  x?: number;
  y?: number;
  z?: number;
  turn?: number;
  tilt?: number;
  size?: number | [number, number, number];
  dye?: Dyes;
  lift?: number;
}

interface Part {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
}

const DYED: [RegExp, keyof Dyes][] = [
  [/^RoundTiles/, 'roof'],
  [/^Plaster/, 'wall'],
  [/^WoodTrim|^Trim_Furniture/, 'wood'],
  [/^Banner/, 'cloth'],
  [/^Trim_Props/, 'paint'],
  [/^Vine/, 'leaf'],
  [/^Trim_Metal/, 'metal'],
];
const ALL_WHITE = new THREE.Color(0xffffff);
const PAINT_LIFT = 2.4;
const pieces = new Map<string, Part[]>();
const originals = new Map<string, THREE.Object3D>();

function floats(source: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferAttribute {
  const { count, itemSize } = source;
  const data = new Float32Array(count * itemSize);
  for (let i = 0; i < count; i++) for (let k = 0; k < itemSize; k++) data[i * itemSize + k] = source.getComponent(i, k);
  return new THREE.BufferAttribute(data, itemSize);
}

function prepare(material: THREE.MeshStandardMaterial): void {
  if (material.userData.shared) return;
  material.userData.shared = true;
  const { name } = material;
  material.vertexColors = true;
  material.metalness = /Metal/.test(name) ? 0.35 : 0;
  material.roughness = /Metal|Props/.test(name) ? 0.45 : 0.85;
  material.emissive.set(0);
  if (/^Vine/.test(name)) {
    material.side = THREE.DoubleSide;
    material.transparent = false;
    material.alphaTest = 0.5;
  }
  if (/WindowGlass/.test(name)) {
    material.map = null;
    material.transparent = false;
    material.opacity = 1;
    material.color.set(0xffe2a0);
    material.emissive.set(0xffc766);
    material.emissiveIntensity = 0.55;
    material.roughness = 0.2;
  }
}

export async function loadPlaces(): Promise<void> {
  const file = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}art/places.glb`);
  const vivid = new THREE.Color();
  const tone = { h: 0, s: 0, l: 0 };
  const skinned: THREE.SkinnedMesh[] = [];
  file.scene.traverse((o) => o instanceof THREE.SkinnedMesh && skinned.push(o));
  file.scene.updateMatrixWorld(true);
  for (const old of skinned) {
    const shape = old.geometry.clone();
    const { count } = shape.getAttribute('position');
    const rest = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    const spot = new THREE.Vector3();
    for (let i = 0; i < count; i++) rest.setXYZ(i, ...old.getVertexPosition(i, spot).toArray());
    shape.setAttribute('position', rest);
    const plain = new THREE.Mesh(shape, old.material);
    plain.name = old.name;
    old.parent!.add(plain);
    old.removeFromParent();
  }
  file.scene.updateMatrixWorld(true);
  for (const group of file.scene.children) {
    const parts: Part[] = [];
    group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const material = object.material as THREE.MeshStandardMaterial;
      prepare(material);
      const from = object.geometry as THREE.BufferGeometry;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', floats(from.getAttribute('position')));
      geometry.setAttribute('normal', floats(from.getAttribute('normal')));
      const { count } = geometry.getAttribute('position');
      geometry.setAttribute('uv', from.hasAttribute('uv') ? floats(from.getAttribute('uv')) : new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      const colors = new Float32Array(count * 3).fill(1);
      const given = /Vertex$/.test(material.name) ? from.getAttribute('color') : undefined;
      if (given) {
        for (let i = 0; i < given.count; i++) {
          vivid.setRGB(given.getX(i), given.getY(i), given.getZ(i)).getHSL(tone, THREE.SRGBColorSpace);
          vivid.setHSL(tone.h, Math.min(1, tone.s * 1.25), Math.min(0.92, 0.3 + tone.l * 0.75), THREE.SRGBColorSpace).multiplyScalar(PAINT_LIFT);
          vivid.toArray(colors, i * 3);
        }
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geometry.setIndex(from.index);
      geometry.userData.shared = true;
      object.geometry = geometry;
      object.castShadow = object.receiveShadow = true;
      parts.push({ geometry: geometry.clone().applyMatrix4(object.matrixWorld), material });
    });
    pieces.set(group.name, parts);
    originals.set(group.name, group);
  }
}

export function pieceNames(): string[] {
  return [...pieces.keys()];
}

export function loosePiece(name: string): THREE.Object3D {
  const original = originals.get(name);
  if (!original) throw new Error(`No piece called ${name}`);
  return original.clone();
}

export function assemble(list: Placement[]): THREE.Group {
  const byMaterial = new Map<THREE.MeshStandardMaterial, THREE.BufferGeometry[]>();
  const place = new THREE.Object3D();
  const dye = new THREE.Color();
  for (const { name, x = 0, y = 0, z = 0, turn = 0, tilt = 0, size = 1, dye: dyes, lift = 1 } of list) {
    const parts = pieces.get(name);
    if (!parts) throw new Error(`No piece called ${name}`);
    place.position.set(x, y, z);
    place.rotation.set(tilt, turn, 0, 'YXZ');
    if (typeof size === 'number') place.scale.setScalar(size);
    else place.scale.set(...size);
    place.updateMatrix();
    for (const { geometry, material } of parts) {
      const copy = geometry.clone().applyMatrix4(place.matrix);
      const slot = DYED.find(([pattern]) => pattern.test(material.name))?.[1];
      const color = slot && dyes?.[slot];
      if (lift !== 1 || (color !== undefined && !dye.set(color).equals(ALL_WHITE))) {
        dye.set(color ?? ALL_WHITE).multiplyScalar(lift);
        const colors = copy.getAttribute('color') as THREE.BufferAttribute;
        for (let i = 0; i < colors.count; i++) colors.setXYZ(i, colors.getX(i) * dye.r, colors.getY(i) * dye.g, colors.getZ(i) * dye.b);
      }
      byMaterial.set(material, [...(byMaterial.get(material) ?? []), copy]);
    }
  }
  const group = new THREE.Group();
  for (const [material, geometries] of byMaterial) {
    const merged = mergeGeometries(geometries);
    for (const one of geometries) one.dispose();
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

export function makeChest(): { object: THREE.Group; lid: THREE.Group } {
  const object = new THREE.Group();
  const lid = new THREE.Group();
  const chest = loosePiece('Chest_Wood');
  const top = chest.getObjectByName('Chest_Wood_Lid');
  if (!top) throw new Error('The chest has no lid');
  const hinge = new THREE.Vector3(0, 0.4286, -0.3143);
  object.add(chest, lid);
  lid.position.copy(hinge);
  lid.add(top);
  top.position.sub(hinge);
  const gold = assemble([{ name: 'Coin_Pile', y: 0.3, size: [4.6, 3.6, 3.2], dye: { metal: 0xffc62e } }, { name: 'Coin_Pile', x: 0.22, y: 0.4, turn: 1.3, size: 3, dye: { metal: 0xffd452 } }]);
  gold.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = false;
  });
  object.add(gold);
  return { object, lid };
}
