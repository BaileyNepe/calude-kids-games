import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Document, NodeIO, type GLTF, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, meshopt, prune, textureCompress, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { slim } from './slim';

const packs = resolve(process.argv[2] ?? '');
const folder = join(packs, 'stylized-nature-megakit/files');
if (!process.argv[2] || !existsSync(folder)) throw new Error('Usage: vite-node scripts/build-nature.ts <folder with the unpacked Quaternius packs>');
const out = resolve('public/art');

const PICKED = [
  'CommonTree_1', 'CommonTree_3', 'CommonTree_5', 'TwistedTree_1', 'TwistedTree_3', 'Pine_1', 'Pine_3', 'Bush_Common', 'Bush_Common_Flowers',
  'Flower_3_Group', 'Flower_3_Single', 'Flower_4_Group', 'Flower_4_Single', 'Grass_Common_Short', 'Grass_Wispy_Short', 'Grass_Wispy_Tall', 'Clover_1', 'Clover_2',
  'Fern_1', 'Plant_1', 'Plant_7_Big', 'Petal_1', 'Petal_3', 'Mushroom_Common', 'Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3', 'Pebble_Round_1', 'Pebble_Round_3',
  'RockPath_Round_Wide', 'RockPath_Round_Small_1', 'RockPath_Round_Small_2',
];
const PLAIN: Record<string, string> = { 'Leaves_NormalTree_C.png': 'Leaves_NormalTree.png', 'Leaves_TwistedTree_C.png': 'Leaves_TwistedTree.png', 'Leaf_Pine_C.png': 'Leaf_Pine.png' };

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

async function read(name: string): Promise<Document> {
  const json = JSON.parse(readFileSync(join(folder, 'glTF', `${name}.gltf`), 'utf8')) as GLTF.IGLTF;
  const resources: Record<string, Uint8Array<ArrayBuffer>> = {};
  for (const { uri } of [...(json.buffers ?? []), ...(json.images ?? [])]) {
    if (!uri) continue;
    const file = PLAIN[uri] ?? decodeURIComponent(uri);
    const real = [join(folder, 'Textures', file), join(folder, 'glTF', file)].find((path) => existsSync(path));
    if (!real) throw new Error(`${name} needs ${file}, which is not in the pack`);
    resources[uri] = new Uint8Array(readFileSync(real));
  }
  return io.readJSON({ json, resources });
}

mkdirSync(out, { recursive: true });
const began = performance.now();
const doc = new Document();
const scene = doc.createScene('nature');
const sources = await Promise.all(PICKED.map(async (name) => ({ name, source: await read(name) })));
for (const { name, source } of sources) {
  const map = mergeDocuments(doc, source);
  const group = doc.createNode(name);
  scene.addChild(group);
  for (const old of source.getRoot().listScenes()) {
    for (const child of old.listChildren()) group.addChild(map.get(child) as Node);
    (map.get(old) as typeof scene).dispose();
  }
}
await doc.transform(
  unpartition(),
  dedup(),
  slim((_, material) => (/^Leaves_|^Leaf_/.test(material) ? 1 : /Grass/.test(material) ? 0.4 : 0.45), 0.012),
  prune({ keepLeaves: true }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 88 }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
await io.write(join(out, 'nature.glb'), doc);
await sharp(join(folder, 'Textures/Flowers.png')).resize(800, 800, { fit: 'fill' }).webp({ quality: 90 }).toFile(join(out, 'flowers.webp'));
console.log(`nature: ${(statSync(join(out, 'nature.glb')).size / 1048576).toFixed(2)} MB, ${PICKED.length} models, ${((performance.now() - began) / 1000).toFixed(1)} s`);
