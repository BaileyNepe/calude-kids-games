import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { Document, NodeIO, type GLTF, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, meshopt, prune, textureCompress, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const packs = resolve(process.argv[2] ?? '');
const folders = ['medieval-village-megakit/files', 'fantasy-props-megakit/files'].map((f) => join(packs, f));
if (!process.argv[2] || !folders.every((f) => existsSync(f))) throw new Error('Usage: vite-node scripts/build-places.ts <folder with the unpacked Quaternius packs>');
const out = resolve('public/art');

const PICKED = [
  'Wall_Plaster_Straight', 'Wall_Plaster_Straight_Base', 'Wall_Plaster_Door_Round', 'Wall_Plaster_Window_Wide_Round', 'Window_Wide_Round1', 'WindowShutters_Wide_Round_Open',
  'Door_1_Round', 'DoorFrame_Round_WoodDark', 'Corner_Exterior_Wood', 'Roof_RoundTiles_4x4', 'Roof_RoundTiles_4x6', 'Roof_RoundTiles_6x6', 'Roof_Front_Brick4', 'Roof_Front_Brick6',
  'Roof_Tower_RoundTiles', 'Prop_Chimney', 'Prop_Vine1', 'Prop_Vine2', 'Prop_Vine4', 'Prop_Vine9', 'Prop_WoodenFence_Single', 'Prop_WoodenFence_Extension1', 'Prop_Crate', 'Floor_WoodLight',
  'Cauldron', 'Potion_1', 'Potion_2', 'Potion_4', 'Bottle_1', 'SmallBottle', 'SmallBottles_1', 'Shelf_Simple', 'Shelf_Arch', 'Shelf_Small_Bottles', 'Bookcase_2', 'Cabinet',
  'Book_Stack_1', 'Book_Stack_2', 'BookStand', 'BookGroup_Medium_1', 'BookGroup_Small_1', 'Candle_1', 'CandleStick_Triple', 'Table_Large', 'Workbench', 'Stool', 'Barrel', 'Barrel_Apples',
  'Crate_Wooden', 'Chest_Wood', 'Coin', 'Coin_Pile', 'Key_Gold', 'Lantern_Wall', 'Mug', 'Rope_1', 'Scroll_1', 'Stall_Cart_Empty', 'Stall_Empty', 'FarmCrate_Apple', 'FarmCrate_Carrot',
  'Vase_2', 'Vase_4', 'Bucket_Wooden_1', 'Bench', 'Chalice',
  'Bed_Twin1', 'Bed_Twin2', 'Nightstand_Shelf', 'CandleStick_Stand', 'Banner_1_Cloth', 'FarmCrate_Empty', 'Pot_1', 'BookGroup_Medium_2',
];
const DYED: Record<string, [number, number]> = { RoundTiles: [222, 20], Plaster: [240, 7], Banner: [240, 8] };
const BRIGHTER: Record<string, [number, number]> = { WoodTrim: [1.55, 1.2], Trim_Furniture: [1.5, 1.2], RockTrim: [1.45, 0.9], Brick: [1.35, 1], Trim_Metal: [1.25, 1.1] };

function filesIn(folder: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) if (entry.isFile() && !found.has(entry.name)) found.set(entry.name, join(entry.parentPath, entry.name));
  return found;
}
const shelves = folders.map(filesIn);

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

async function read(name: string): Promise<Document> {
  const shelf = shelves.find((s) => s.has(`${name}.gltf`));
  if (!shelf) throw new Error(`${name} is not in the packs`);
  const json = JSON.parse(readFileSync(shelf.get(`${name}.gltf`)!, 'utf8')) as GLTF.IGLTF;
  const resources: Record<string, Uint8Array<ArrayBuffer>> = {};
  for (const { uri } of [...(json.buffers ?? []), ...(json.images ?? [])]) {
    if (!uri) continue;
    const file = shelf.get(basename(decodeURIComponent(uri))) ?? shelf.get(basename(uri).replace('_png.png', '.png'));
    if (!file) throw new Error(`${name} needs ${uri}, which is not in the pack`);
    resources[uri] = new Uint8Array(readFileSync(file));
  }
  return io.readJSON({ json, resources });
}

mkdirSync(out, { recursive: true });
const doc = new Document();
const scene = doc.createScene('places');
for (const { name, source } of await Promise.all(PICKED.map(async (name) => ({ name, source: await read(name) })))) {
  const map = mergeDocuments(doc, source);
  const group = doc.createNode(name);
  scene.addChild(group);
  for (const old of source.getRoot().listScenes()) {
    for (const child of old.listChildren()) group.addChild(map.get(child) as Node);
    (map.get(old) as typeof scene).dispose();
  }
}
const root = doc.getRoot();
for (const material of root.listMaterials()) {
  material.setName(material.getName().replace(/^(MI|M|MAT)_/, ''));
  material.setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
  if (!material.getName().endsWith('Vertex')) {
    for (const mesh of root.listMeshes()) for (const part of mesh.listPrimitives()) if (part.getMaterial() === material) part.setAttribute('COLOR_0', null);
  }
}
await doc.transform(unpartition(), dedup(), prune({ keepLeaves: true }));
for (const material of root.listMaterials()) {
  const texture = material.getBaseColorTexture();
  if (!texture || texture.getExtras().done) continue;
  texture.setExtras({ done: true });
  const name = material.getName().replace(/_(Vertex|Wear)$/, '');
  const picture = sharp(Buffer.from(texture.getImage()!));
  if (DYED[name]) {
    material.setBaseColorFactor([1, 1, 1, 1]);
    const plain = await picture.greyscale().toColourspace('b-w').png().toBuffer();
    const { channels } = await sharp(plain).stats();
    const { mean, stdev } = channels[0]!;
    const stretch = Math.min(1.6, DYED[name]![1] / Math.max(stdev, 1));
    const grey = sharp(plain).linear(stretch, DYED[name]![0] - mean * stretch).toColourspace('srgb');
    texture.setImage(new Uint8Array(await grey.png().toBuffer())).setMimeType('image/png');
  } else if (BRIGHTER[name]) {
    const [brightness, saturation] = BRIGHTER[name]!;
    texture.setImage(new Uint8Array(await picture.modulate({ brightness, saturation }).png().toBuffer())).setMimeType('image/png');
  }
}
console.log(root.listMaterials().map((m) => `${m.getName()}${m.getBaseColorTexture() ? '' : ' (plain)'}${m.getAlphaMode() === 'OPAQUE' ? '' : ` ${m.getAlphaMode()}`}`).join(', '));
await doc.transform(
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 84, slots: /baseColor/ }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 80, slots: /normal/ }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
await io.write(join(out, 'places.glb'), doc);
console.log(`places: ${(statSync(join(out, 'places.glb')).size / 1048576).toFixed(2)} MB, ${PICKED.length} models`);
