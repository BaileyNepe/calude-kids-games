import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { Document, NodeIO, type Accessor, type GLTF, type Node, type Skin } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, meshopt, prune, resample, textureCompress, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { slim } from './slim';

const packs = resolve(process.argv[2] ?? '');
const out = resolve('public/art');
if (!process.argv[2] || !existsSync(packs)) throw new Error('Usage: vite-node scripts/build-people.ts <folder with the unpacked Quaternius packs>');

const BASE = join(packs, 'universal-base-characters/files/Universal Base Characters[Standard]');
const OUTFITS = join(packs, 'modular-character-outfits-fantasy/files/Modular Character Outfits - Fantasy[Standard]');
const MOVES = join(packs, 'universal-animation-library/files/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb');
const HAIR = join(BASE, 'Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)');
const CLOTHES = join(OUTFITS, 'Legacy/Exports/glTF (Godot-Unreal)/Outfits');

const CLIPS: Record<string, string> = {
  Idle_Talking_Loop: 'talk', Walk_Loop: 'walk', Jog_Fwd_Loop: 'jog', Sprint_Loop: 'run',
  Sitting_Idle_Loop: 'sit', Sitting_Talking_Loop: 'sit-talk', Dance_Loop: 'dance', Interact: 'interact', PickUp_Table: 'pick-up',
  Jump_Start: 'jump-start', Jump_Loop: 'jump', Jump_Land: 'jump-land', Swim_Fwd_Loop: 'swim', Swim_Idle_Loop: 'float',
  Fixing_Kneeling: 'fix', Driving_Loop: 'drive', Push_Loop: 'push', Spell_Simple_Idle_Loop: 'cast-idle', Spell_Simple_Shoot: 'cast',
};
const UPRIGHT = new Set(['talk', 'interact', 'pick-up', 'cast-idle', 'cast']);
const LEGS = /^(pelvis|thigh|calf|foot|ball)/;
const FPS = 24;

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

async function readPack(file: string): Promise<Document> {
  const json = JSON.parse(readFileSync(file, 'utf8')) as GLTF.IGLTF;
  const resources: Record<string, Uint8Array<ArrayBuffer>> = {};
  for (const { uri } of [...(json.buffers ?? []), ...(json.images ?? [])]) {
    if (!uri) continue;
    const name = decodeURIComponent(uri).replace('_png.png', '.png');
    const folders = [dirname(file), join(OUTFITS, 'Textures/Peasant'), join(OUTFITS, 'Textures/Ranger'), join(OUTFITS, 'Textures/Base'), join(BASE, 'Hairstyles/Textures')];
    const real = folders.map((folder) => join(folder, name)).find((path) => existsSync(path));
    if (!real) throw new Error(`${file} needs ${name}, which is not in the pack`);
    resources[uri] = new Uint8Array(readFileSync(real));
  }
  return io.readJSON({ json, resources });
}

interface Face {
  eyeX: number;
  eyeY: number;
  noseY: number;
  mouthY: number;
  chinY: number;
  jaw: number;
  brow: number;
  browY: number;
}

interface Body {
  id: 'girl' | 'boy';
  face: Face;
  body: string;
  hair: string[];
  outfits: string[];
}
const BODIES: Body[] = [
  { id: 'girl', face: { eyeX: 0.0345, eyeY: 1.656, noseY: 1.617, mouthY: 1.587, chinY: 1.55, jaw: 0.07, brow: 0.5, browY: 1.6705 }, body: 'Superhero_Female_FullBody', hair: ['Hair_Long', 'Hair_Flowing', 'Hair_Buns'], outfits: ['Male_Peasant', 'Female_Ranger'] },
  { id: 'boy', face: { eyeX: 0.0338, eyeY: 1.699, noseY: 1.655, mouthY: 1.624, chinY: 1.593, jaw: 0.14, brow: 0.66, browY: 1.7125 }, body: 'Superhero_Male_FullBody', hair: ['Hair_SimpleParted', 'Hair_Buzzed'], outfits: ['Male_Peasant', 'Male_Ranger'] },
];

function bindTurns(skin: Skin): Map<string, Quaternion> {
  const inverse = skin.getInverseBindMatrices()!;
  const turns = new Map<string, Quaternion>();
  const p = new Vector3();
  const s = new Vector3();
  skin.listJoints().forEach((joint, i) => {
    const q = new Quaternion();
    new Matrix4().fromArray(inverse.getElement(i, [])).invert().decompose(p, q, s);
    turns.set(joint.getName(), q);
  });
  return turns;
}

function heightOf(skin: Skin, name: string): number {
  const at = skin.listJoints().findIndex((j) => j.getName() === name);
  return new Vector3().setFromMatrixPosition(new Matrix4().fromArray(skin.getInverseBindMatrices()!.getElement(at, [])).invert()).y;
}

function sampleTurn(times: Accessor, values: Accessor, t: number, target: Quaternion): Quaternion {
  const n = times.getCount();
  let i = 0;
  while (i < n - 2 && times.getScalar(i + 1) <= t) i++;
  const a = times.getScalar(i);
  const b = times.getScalar(Math.min(i + 1, n - 1));
  const k = b > a ? Math.min(1, Math.max(0, (t - a) / (b - a))) : 0;
  const next = new Quaternion().fromArray(values.getElement(Math.min(i + 1, n - 1), []));
  return target.fromArray(values.getElement(i, [])).slerp(next, k);
}

function samplePlace(times: Accessor, values: Accessor, t: number, target: Vector3): Vector3 {
  const n = times.getCount();
  let i = 0;
  while (i < n - 2 && times.getScalar(i + 1) <= t) i++;
  const a = times.getScalar(i);
  const b = times.getScalar(Math.min(i + 1, n - 1));
  const k = b > a ? Math.min(1, Math.max(0, (t - a) / (b - a))) : 0;
  return target.fromArray(values.getElement(i, [])).lerp(new Vector3().fromArray(values.getElement(Math.min(i + 1, n - 1), [])), k);
}

function addClips(doc: Document, skin: Skin, moves: Document): void {
  const from = moves.getRoot().listSkins()[0]!;
  const restFrom = bindTurns(from);
  const restTo = bindTurns(skin);
  const scale = heightOf(skin, 'pelvis') / heightOf(from, 'pelvis');
  const sources = new Map(from.listJoints().map((j) => [j.getName(), j]));
  const joints = skin.listJoints();
  const parentOf = (n: Node): Node | null => n.getParentNode();
  const names = new Set(joints.map((j) => j.getName()));

  for (const clip of moves.getRoot().listAnimations()) {
    const name = CLIPS[clip.getName()];
    if (!name) continue;
    const turns = new Map<string, [Accessor, Accessor]>();
    let hips: [Accessor, Accessor] | null = null;
    let length = 0;
    for (const channel of clip.listChannels()) {
      const bone = channel.getTargetNode()?.getName() ?? '';
      const sampler = channel.getSampler()!;
      const pair: [Accessor, Accessor] = [sampler.getInput()!, sampler.getOutput()!];
      length = Math.max(length, pair[0].getScalar(pair[0].getCount() - 1));
      if (channel.getTargetPath() === 'rotation') turns.set(bone, pair);
      if (channel.getTargetPath() === 'translation' && bone === 'pelvis') hips = pair;
    }
    const frames = Math.max(2, Math.round(length * FPS) + 1);
    const times = Float32Array.from({ length: frames }, (_, i) => (i / (frames - 1)) * length);
    const tracks = new Map(joints.map((j) => [j.getName(), new Float32Array(frames * 4)]));
    const places = new Float32Array(frames * 3);
    const pelvisFrom = new Vector3().fromArray(sources.get('pelvis')!.getTranslation());
    const pelvisTo = new Vector3().fromArray(joints.find((j) => j.getName() === 'pelvis')!.getTranslation());

    for (let f = 0; f < frames; f++) {
      const t = times[f]!;
      const worldFrom = new Map<string, Quaternion>();
      const worldTo = new Map<string, Quaternion>();
      const lean = new Quaternion();
      for (const joint of joints) {
        const bone = joint.getName();
        const source = sources.get(bone)!;
        const pair = turns.get(bone);
        const local = pair ? sampleTurn(pair[0], pair[1], t, new Quaternion()) : new Quaternion().fromArray(source.getRotation());
        const parent = parentOf(joint)?.getName() ?? '';
        const above = names.has(parent) ? worldFrom.get(parent)! : new Quaternion();
        const now = above.clone().multiply(local);
        worldFrom.set(bone, now);
        const change = now.clone().multiply(restFrom.get(bone)!.clone().invert());
        if (bone === 'pelvis') lean.copy(change).invert();
        if (UPRIGHT.has(name)) {
          if (LEGS.test(bone)) change.identity();
          else if (bone !== 'root') change.premultiply(lean);
        }
        const goal = change.multiply(restTo.get(bone)!);
        worldTo.set(bone, goal);
        const aboveTo = names.has(parent) ? worldTo.get(parent)! : new Quaternion();
        const track = tracks.get(bone)!;
        const result = aboveTo.clone().invert().multiply(goal).normalize();
        if (f > 0 && result.dot(new Quaternion().fromArray(track, (f - 1) * 4)) < 0) result.set(-result.x, -result.y, -result.z, -result.w);
        result.toArray(track, f * 4);
      }
      const place = hips && !UPRIGHT.has(name) ? samplePlace(hips[0], hips[1], t, new Vector3()) : pelvisFrom.clone();
      place.sub(pelvisFrom).multiplyScalar(scale).add(pelvisTo).toArray(places, f * 3);
    }

    writeClip(doc, skin, name, times, tracks, places);
  }
}

function writeClip(doc: Document, skin: Skin, name: string, times: Float32Array<ArrayBuffer>, tracks: Map<string, Float32Array<ArrayBuffer>>, places: Float32Array<ArrayBuffer>): void {
  const buffer = doc.getRoot().listBuffers()[0]!;
  const animation = doc.createAnimation(name);
  const input = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
  for (const joint of skin.listJoints()) {
    const bone = joint.getName();
    if (bone === 'root') continue;
    const turn = doc.createAnimationSampler().setInput(input).setOutput(doc.createAccessor().setType('VEC4').setArray(tracks.get(bone)!).setBuffer(buffer));
    animation.addSampler(turn).addChannel(doc.createAnimationChannel().setTargetNode(joint).setTargetPath('rotation').setSampler(turn));
    if (bone !== 'pelvis') continue;
    const move = doc.createAnimationSampler().setInput(input).setOutput(doc.createAccessor().setType('VEC3').setArray(places).setBuffer(buffer));
    animation.addSampler(move).addChannel(doc.createAnimationChannel().setTargetNode(joint).setTargetPath('translation').setSampler(move));
  }
}

type Turns = Record<string, Quaternion>;
interface Pose {
  turns: Turns;
  lift?: number;
  sway?: number;
}
const deg = Math.PI / 180;
const spin = (x: number, y: number, z: number): Quaternion => new Quaternion().setFromEuler(new Euler(x * deg, y * deg, z * deg, 'XYZ'));
const FINGERS = ['index', 'middle', 'ring', 'pinky'];

function arm(turns: Turns, side: 'l' | 'r', upper: [number, number, number], lower: [number, number, number], hand: [number, number, number], curl: number): void {
  const m = side === 'l' ? 1 : -1;
  const at = ([x, y, z]: [number, number, number]): Quaternion => spin(x, y * m, z * m);
  turns[`upperarm_${side}`] = at(upper);
  turns[`lowerarm_${side}`] = turns[`upperarm_${side}`]!.clone().multiply(at(lower));
  turns[`hand_${side}`] = turns[`lowerarm_${side}`]!.clone().multiply(at(hand));
  FINGERS.forEach((finger, i) => {
    for (const joint of [1, 2, 3]) turns[`${finger}_0${joint}_${side}`] = turns[`hand_${side}`]!.clone().multiply(at([0, 0, -(curl + i * 2) * joint]));
  });
}

function standing(t: number, length: number): Pose {
  const w = (t / length) * Math.PI * 2;
  const breath = Math.sin(w * 2);
  const turns: Turns = {
    spine_01: spin(0, 0, Math.sin(w) * 0.8),
    spine_03: spin(-1.2 * breath, Math.sin(w) * 1.5, 0),
    neck_01: spin(1, Math.sin(w) * 2, 0),
    Head: spin(-1 + breath * 0.5, Math.sin(w + 0.6) * 5, Math.sin(w) * 1.5),
  };
  for (const side of ['l', 'r'] as const) arm(turns, side, [4, 0, -73 - breath], [0, -16, -4], [0, 0, -4], 13);
  return { turns, sway: Math.sin(w) * 0.008 };
}

const POSES: { name: string; length: number; at: (t: number, length: number) => Pose }[] = [
  { name: 'idle', length: 5, at: standing },
  {
    name: 'wave',
    length: 1.6,
    at(t, length) {
      const pose = standing(t, length);
      const w = (t / length) * Math.PI * 4;
      arm(pose.turns, 'r', [0, -12, 8], [0, -28, 78 + Math.sin(w) * 16], [0, 0, Math.sin(w - 0.7) * 14], 3);
      pose.turns.Head = spin(-3, -4, -4);
      return { turns: pose.turns };
    },
  },
  {
    name: 'cheer',
    length: 0.9,
    at(t, length) {
      const w = (t / length) * Math.PI * 2;
      const up = Math.max(0, Math.sin(w));
      const dip = Math.max(0, -Math.sin(w));
      const turns: Turns = { spine_03: spin(-6 * up, 0, 0), Head: spin(-10 * up, 0, 0) };
      for (const side of ['l', 'r'] as const) {
        arm(turns, side, [0, -14, 42 + up * 16], [0, -20, 24 + dip * 22], [0, 0, 0], 26);
        turns[`thigh_${side}`] = spin(-24 * dip, 0, 0);
        turns[`calf_${side}`] = spin(24 * dip + 14 * up, 0, 0);
        turns[`foot_${side}`] = spin(24 * up, 0, 0);
      }
      return { turns, lift: up * 0.13 - dip * 0.07 };
    },
  },
  {
    name: 'disco',
    length: 2,
    at(t, length) {
      const w = (t / length) * Math.PI * 2;
      const beat = Math.sin(w * 2);
      const side = Math.sin(w);
      const up = smooth(-0.35, 0.35, side);
      const turns: Turns = { pelvis: spin(0, side * 14, side * 5), spine_01: spin(0, side * 6, -side * 5), spine_03: spin(-3, -side * 16, -side * 6), Head: spin(-4 * up, -side * 18, side * 6) };
      const point = (high: number): [[number, number, number], [number, number, number]] => [[0, -20 - 14 * high, -58 + 112 * high], [0, -44 + 30 * high, 10 * high]];
      const [right, left] = [point(up), point(1 - up)];
      arm(turns, 'r', right[0], right[1], [0, 0, 0], 12);
      arm(turns, 'l', left[0], left[1], [0, 0, 0], 12);
      for (const s of ['l', 'r'] as const) {
        const bend = Math.max(0, (s === 'l' ? 1 : -1) * side) * 24 + 6 + beat * 3;
        turns[`thigh_${s}`] = spin(-bend, 0, s === 'l' ? 4 : -4);
        turns[`calf_${s}`] = spin(bend, 0, 0);
        turns[`foot_${s}`] = spin(0, 0, 0);
      }
      return { turns, sway: side * 0.05, lift: -0.025 + beat * 0.012 };
    },
  },
  {
    name: 'robot',
    length: 3.2,
    at(t, length) {
      const beats: [number, number, number][] = [[80, -80, 20], [-80, 80, -20], [80, 80, 0], [-80, -80, 0]];
      const at = (t / length) * beats.length;
      const now = Math.floor(at) % beats.length;
      const k = smooth(0.62, 0.92, at % 1);
      const mix = (i: 0 | 1 | 2): number => beats[now]![i] + (beats[(now + 1) % beats.length]![i] - beats[now]![i]) * k;
      const turns: Turns = { spine_01: spin(0, mix(2) * 0.5, 0), spine_03: spin(0, mix(2) * 0.8, 0), Head: spin(0, -mix(2) * 1.2, 0) };
      arm(turns, 'l', [0, 0, -4], [0, 0, mix(0)], [0, 0, 0], 2);
      arm(turns, 'r', [0, 0, -4], [0, 0, mix(1)], [0, 0, 0], 2);
      return { turns, lift: -0.012 * Math.sin(Math.min(1, k) * Math.PI) };
    },
  },
  {
    name: 'hop',
    length: 1.2,
    at(t, length) {
      const w = (t / length) * Math.PI * 2;
      const air = Math.abs(Math.sin(w));
      const side = Math.cos(w) > 0 ? 1 : -1;
      const sweep = Math.sin(w) * 26;
      const turns: Turns = { spine_01: spin(4, 0, sweep * 0.25), spine_03: spin(0, 0, sweep * 0.3), Head: spin(-4, 0, -sweep * 0.3) };
      arm(turns, 'l', [0, -10, 46 + sweep], [0, -14, 34], [0, 0, 0], 8);
      arm(turns, 'r', [0, -10, 46 - sweep], [0, -14, 34], [0, 0, 0], 8);
      for (const s of ['l', 'r'] as const) {
        const kick = (s === 'l' ? side : -side) > 0 ? air : 0;
        const dip = (1 - air) * 20;
        turns[`thigh_${s}`] = spin(-dip - kick * 34, 0, 0);
        turns[`calf_${s}`] = spin(dip + kick * 44, 0, 0);
        turns[`foot_${s}`] = spin(air * 20, 0, 0);
      }
      return { turns, lift: air * 0.12 - (1 - air) * 0.05 };
    },
  },
  {
    name: 'think',
    length: 4,
    at(t, length) {
      const pose = standing(t, length);
      arm(pose.turns, 'l', [0, -34, -62], [0, -84, 0], [0, 0, 0], 14);
      arm(pose.turns, 'r', [0, -38, -66], [0, -30, 128], [0, 0, -24], 20);
      pose.turns.Head = spin(3 + Math.sin((t / length) * Math.PI * 2) * 2, 8, 5);
      return pose;
    },
  },
];

function addPoses(doc: Document, skin: Skin): void {
  const joints = skin.listJoints();
  const rest = bindTurns(skin);
  const pelvis = joints.find((j) => j.getName() === 'pelvis')!;
  const home = pelvis.getTranslation();
  for (const { name, length, at } of POSES) {
    const frames = Math.round(length * FPS) + 1;
    const times = Float32Array.from({ length: frames }, (_, i) => (i / (frames - 1)) * length);
    const tracks = new Map(joints.map((j) => [j.getName(), new Float32Array(frames * 4)]));
    const places = new Float32Array(frames * 3);
    for (let f = 0; f < frames; f++) {
      const pose = at(times[f]!, length);
      const changes = new Map<string, Quaternion>();
      for (const joint of joints) {
        const bone = joint.getName();
        const above = joint.getParentNode()?.getName() ?? '';
        const change = pose.turns[bone] ?? (LEGS.test(bone) && bone !== 'pelvis' && !/^(foot|ball|calf)/.test(bone) ? undefined : changes.get(above)) ?? new Quaternion();
        changes.set(bone, change);
        const goal = change.clone().multiply(rest.get(bone)!);
        const parent = changes.has(above) ? changes.get(above)!.clone().multiply(rest.get(above)!) : new Quaternion();
        const track = tracks.get(bone)!;
        const local = parent.invert().multiply(goal).normalize();
        if (f > 0 && local.dot(new Quaternion().fromArray(track, (f - 1) * 4)) < 0) local.set(-local.x, -local.y, -local.z, -local.w);
        local.toArray(track, f * 4);
      }
      places.set([home[0] + (pose.sway ?? 0), home[1], home[2] + (pose.lift ?? 0)], f * 3);
    }
    writeClip(doc, skin, name, times, tracks, places);
  }
}

const smooth = (lo: number, hi: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

function browLine(place: Accessor): (x: number) => number {
  const bins = Array.from({ length: 9 }, () => ({ sum: 0, n: 0 }));
  const at = (x: number): number => Math.min(8, Math.max(0, ((x - 0.008) / 0.055) * 8));
  for (let i = 0; i < place.getCount(); i++) {
    const [x, y] = place.getElement(i, []) as unknown as [number, number];
    const bin = bins[Math.round(at(Math.abs(x)))]!;
    bin.sum += y;
    bin.n++;
  }
  const line = bins.map((b) => (b.n ? b.sum / b.n : 0));
  line.forEach((y, i) => {
    if (y === 0) line[i] = line[i - 1] || line.find((v) => v > 0)!;
  });
  return (x) => {
    const t = at(x);
    const i = Math.min(7, Math.floor(t));
    return line[i]! + (line[i + 1]! - line[i]!) * (t - i);
  };
}

function younger(node: Node, face: Face): void {
  const brows = node.getName() === 'brows';
  for (const primitive of node.getMesh()!.listPrimitives()) {
    const place = primitive.getAttribute('POSITION')!;
    const middle = brows ? browLine(place) : null;
    for (let i = 0; i < place.getCount(); i++) {
      let [x, y, z] = place.getElement(i, []) as unknown as [number, number, number];
      const side = Math.sign(x) || 1;
      const front = smooth(0.0, 0.05, z);
      if (brows) {
        const centre = middle!(Math.abs(x));
        const along = Math.min(1, Math.max(0, (Math.abs(x) - 0.01) / 0.053));
        y = face.browY + (y - centre) * face.brow + 0.0062 * Math.sin(Math.PI * (0.24 + 0.72 * along));
        z += 0.001;
      } else {
        const ex = side * face.eyeX;
        const near = 1 - smooth(0.019, 0.044, Math.hypot(x - ex, (y - face.eyeY) * 1.15));
        x = ex + (x - ex) * (1 + 0.2 * near * front);
        y = face.eyeY + (y - face.eyeY) * (1 + 0.25 * near * front);
      }
      const nose = Math.exp(-(((y - face.noseY) / 0.014) ** 2) - (x / 0.018) ** 2) * front;
      z -= 0.0055 * nose;
      x *= 1 - 0.1 * nose;
      const across = Math.min(1, Math.abs(x) / 0.026);
      const smile = across * across * (1 - smooth(0.028, 0.046, Math.abs(x))) * Math.exp(-(((y - face.mouthY) / 0.015) ** 2)) * front;
      y += 0.0076 * smile;
      x += side * 0.0025 * smile;
      const cheek = Math.exp(-(((Math.abs(x) - 0.041) / 0.014) ** 2) - ((y - face.noseY + 0.004) / 0.016) ** 2) * front;
      z += 0.0035 * cheek;
      y += 0.0015 * cheek;
      const jaw = smooth(face.mouthY + 0.022, face.chinY + 0.008, y) * smooth(face.chinY - 0.045, face.chinY - 0.012, y);
      x *= 1 - face.jaw * jaw;
      y += 0.006 * jaw * front;
      place.setElement(i, [x, y, z]);
    }
  }
}

function lengthen(node: Node): void {
  for (const primitive of node.getMesh()!.listPrimitives()) {
    const place = primitive.getAttribute('POSITION')!;
    for (let i = 0; i < place.getCount(); i++) {
      const [x, y, z] = place.getElement(i, []) as unknown as [number, number, number];
      const below = Math.max(0, 1.61 - y);
      const back = smooth(0.03, -0.04, z);
      const extra = below * (0.75 + 1.75 * back);
      place.setElement(i, [x * (1 - 1.1 * extra * back), y - extra, z - extra * 0.16 * back + extra * 0.12 * (1 - back)]);
    }
  }
}

function keepHead(node: Node): void {
  const joints = node.getSkin()!.listJoints().map((j) => j.getName());
  for (const primitive of node.getMesh()!.listPrimitives()) {
    const place = primitive.getAttribute('POSITION')!;
    const bones = primitive.getAttribute('JOINTS_0')!;
    const weights = primitive.getAttribute('WEIGHTS_0')!;
    const shown = Array.from({ length: place.getCount() }, (_, i) => {
      const b = bones.getElement(i, []);
      const w = weights.getElement(i, []);
      const head = b.reduce((sum, bone, k) => sum + (joints[bone] === 'Head' || joints[bone] === 'neck_01' ? w[k]! : 0), 0);
      return head > 0.12;
    });
    const index = primitive.getIndices()!;
    const old = index.getArray()!;
    const next: number[] = [];
    for (let i = 0; i < old.length; i += 3) {
      const face = [old[i]!, old[i + 1]!, old[i + 2]!];
      if (face.some((v) => shown[v])) next.push(...face);
    }
    index.setArray(new Uint32Array(next));
  }
}

const moves = await io.read(MOVES);

async function build({ id, body, face, hair, outfits }: Body): Promise<void> {
  const doc = await readPack(join(BASE, 'Base Characters/Godot - UE', `${body}.gltf`));
  const root = doc.getRoot();
  const scene = root.listScenes()[0]!;
  const skin = root.listSkins()[0]!;
  const joints = new Map(skin.listJoints().map((j) => [j.getName(), j]));
  const top = skin.listJoints()[0]!.getParentNode() ?? scene;

  for (const node of root.listNodes().filter((n) => n.getMesh())) {
    const material = node.getMesh()!.listPrimitives()[0]!.getMaterial()!.getName();
    const name = material.includes('Eyes') ? 'eyes' : material.includes('Hair') ? 'brows' : 'head';
    node.setName(name);
    if (name === 'head') keepHead(node);
    younger(node, face);
  }

  const extras = [...hair.map((h) => ({ file: join(HAIR, `${h === 'Hair_Flowing' ? 'Hair_Long' : h}.gltf`), set: h })), ...outfits.map((o) => ({ file: join(CLOTHES, `${o}.gltf`), set: o.split('_')[1]! }))];
  for (const extra of extras) {
    const source = await readPack(extra.file);
    const map = mergeDocuments(doc, source);
    for (const from of source.getRoot().listNodes().filter((n) => n.getMesh())) {
      const node = map.get(from) as Node;
      const old = node.getSkin()!;
      const bound = doc.createSkin(`${extra.set}-skin`).setInverseBindMatrices(old.getInverseBindMatrices()).setSkeleton(joints.get('root')!);
      for (const joint of old.listJoints()) bound.addJoint(joints.get(joint.getName())!);
      const part = from.getMesh()!.getName().replace(/^(Fem|M)ale_/, '').replace(/\.\d+$/, '');
      node.setSkin(bound).setName(extra.set.startsWith('Hair') ? extra.set : `${extra.set}:${part.replace(/^(Peasant|Ranger)_/, '')}`);
      if (extra.set === 'Hair_Flowing') lengthen(node);
      top.addChild(node);
    }
    for (const spare of source.getRoot().listScenes()) (map.get(spare) as typeof scene).dispose();
  }

  const kept = new Set<Node>();
  scene.traverse((n) => kept.add(n));
  for (const node of root.listNodes()) if (!kept.has(node)) node.dispose();
  for (const material of root.listMaterials()) if (/Peasant|Ranger|Superhero|Regular|Eye/.test(material.getName())) material.setBaseColorTexture(null);
  addPoses(doc, skin);
  addClips(doc, skin, moves);

  await doc.transform(
    unpartition(),
    dedup(),
    resample({ tolerance: 2e-4 }),
    slim((mesh) => (/Feet/.test(mesh) ? 0.3 : /Arms|Belt|Pauldron|Hood/.test(mesh) ? 0.4 : /Body|Legs/.test(mesh) ? 0.6 : 1), 0.003),
    prune({ keepLeaves: true }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 86 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  const file = join(out, `${id}.glb`);
  await io.write(file, doc);
  const verts = root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + p.getAttribute('POSITION')!.getCount(), 0);
  console.log(`${id}: ${(statSync(file).size / 1048576).toFixed(2)} MB, ${verts} vertices, ${root.listAnimations().length} clips, parts: ${root.listNodes().filter((n) => n.getMesh()).map((n) => n.getName()).join(' ')}`);
}

type Paint = (h: number, s: number, l: number, u: number, v: number) => [number, number, number];

function toHsl(r: number, g: number, b: number): [number, number, number] {
  const hi = Math.max(r, g, b);
  const lo = Math.min(r, g, b);
  const l = (hi + lo) / 2;
  const d = hi - lo;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function toRgb(h: number, s: number, l: number): [number, number, number] {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number): number => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

async function paint(name: string, file: string, size: number, change: Paint): Promise<void> {
  const { data, info } = await sharp(file).resize(size, size).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 3) {
    const at = i / 3;
    const [h, s, l] = toHsl(data[i]! / 255, data[i + 1]! / 255, data[i + 2]! / 255);
    const [r, g, b] = toRgb(...change(h, s, l, (at % size) / size, Math.floor(at / size) / size));
    data[i] = r * 255;
    data[i + 1] = g * 255;
    data[i + 2] = b * 255;
  }
  await sharp(data, { raw: info }).webp({ quality: 88 }).toFile(join(out, `${name}.webp`));
}

async function dyeMap(name: string, file: string, isCloth: (h: number, s: number, l: number) => boolean): Promise<void> {
  const size = 1024;
  const { data } = await sharp(file).resize(size, size).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const count = size * size;
  const light = Buffer.alloc(count);
  const cloth = Buffer.alloc(count);
  const metal = Buffer.alloc(count);
  for (let i = 0; i < count; i++) {
    const [h, s, l] = toHsl(data[i * 3]! / 255, data[i * 3 + 1]! / 255, data[i * 3 + 2]! / 255);
    light[i] = l * 255;
    if (isCloth(h, s, l)) cloth[i] = 255;
    else if (s < 0.14 && l > 0.3) metal[i] = 255;
  }
  const grey = { raw: { width: size, height: size, channels: 1 as const } };
  const [around, clothMask, metalMask] = await Promise.all([
    sharp(light, grey).blur(26).extractChannel(0).raw().toBuffer(),
    sharp(cloth, grey).median(7).blur(1.1).extractChannel(0).raw().toBuffer(),
    sharp(metal, grey).median(5).blur(0.9).extractChannel(0).raw().toBuffer(),
  ]);
  const packed = Buffer.alloc(count * 3);
  for (let i = 0; i < count; i++) {
    const fold = Math.pow((light[i]! + 6) / (around[i]! + 6), 0.75);
    packed[i * 3] = Math.min(1.45, Math.max(0.55, fold)) * 127;
    packed[i * 3 + 1] = clothMask[i]!;
    packed[i * 3 + 2] = metalMask[i]!;
  }
  await sharp(packed, { raw: { width: size, height: size, channels: 3 } }).webp({ quality: 94, smartSubsample: true }).toFile(join(out, `${name}.webp`));
}

async function pictures(): Promise<void> {
  const skin = join(BASE, 'Base Characters/Textures');
  const eye = (hue: number, strength: number): Paint => (h, s, l, u, v) => (Math.hypot(u - 0.51, v - 0.5) < 0.125 && l > 0.03 ? [hue, Math.min(0.75, s * strength), Math.min(0.96, Math.pow(l, 0.72))] : [h, s, l]);
  const soft = (blush: number): Paint => (h, s, l, u, v) => {
    const lips = u < 0.38 && v < 0.38 && (h < 16 || h > 345) ? smooth(0.4, 0.5, s) : 0;
    const cheeks = blush * (Math.exp(-(((u - 0.105) / 0.03) ** 2) - ((v - 0.235) / 0.026) ** 2) + Math.exp(-(((u - 0.255) / 0.03) ** 2) - ((v - 0.235) / 0.026) ** 2));
    const even = 1 - lips;
    const hue = h > 180 ? h - 360 : h;
    const tone = hue + (26 - hue) * 0.8 * even;
    return [(tone - 7 * cheeks + 360) % 360, s + (0.38 - s) * 0.85 * even + 0.07 * cheeks + 0.12 * lips * blush, l + (0.52 - l) * 0.62 * even];
  };
  await Promise.all([
    paint('skin-girl', join(skin, 'T_Superhero_Female_Light_BaseColor.png'), 1024, soft(1)),
    paint('skin-boy', join(skin, 'T_Superhero_Male_Ligh.png'), 1024, soft(0.45)),
    paint('eye-brown', join(skin, 'T_Eye_Brown.png'), 256, eye(24, 1)),
    paint('eye-green', join(skin, 'T_Eye_Brown.png'), 256, eye(138, 0.55)),
    paint('eye-blue', join(skin, 'T_Eye_Brown.png'), 256, eye(206, 0.8)),
    paint('eye-violet', join(skin, 'T_Eye_Brown.png'), 256, eye(265, 0.55)),
    dyeMap('dye-tunic', join(OUTFITS, 'Textures/Peasant/T_Peasant_3_BaseColor.png'), (h, _, l) => h > 90 && h < 300 && l < 0.34),
    dyeMap('dye-ranger', join(OUTFITS, 'Textures/Ranger/T_Ranger_BaseColor.png'), (h, s) => h > 58 && h < 190 && s > 0.2),
  ]);
}

mkdirSync(out, { recursive: true });
const began = performance.now();
const only = process.argv[3];
const wanted = (part: string): boolean => !only || only === part;
await Promise.all([...BODIES.filter((b) => wanted(b.id)).map(build), ...(wanted('pictures') ? [pictures()] : [])]);
console.log(`${((performance.now() - began) / 1000).toFixed(1)} s`);
