import { existsSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune, resample, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const packs = resolve(process.argv[2] ?? '');
const catFile = join(packs, 'cat/animal_cat.glb');
const submarineFile = join(packs, 'submarine/research-submarine.glb');
if (!process.argv[2] || !existsSync(catFile) || !existsSync(submarineFile)) throw new Error('Usage: vite-node scripts/build-extras.ts <folder with the cat and submarine files>');
const out = resolve('public/art');
mkdirSync(out, { recursive: true });

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

const PAINTED: [number, number, number][] = [
  [250, 163, 77],
  [225, 112, 46],
  [255, 245, 231],
];

async function buildCat(): Promise<void> {
  const doc = await io.read(catFile);
  const root = doc.getRoot();
  for (const node of root.listNodes()) if (node.getName().endsWith('LOD1')) node.dispose();
  const material = root.listMaterials()[0]!;
  const picture = Buffer.from(material.getBaseColorTexture()!.getImage()!);
  const size = 1024;
  const { data } = await sharp(picture).resize(size, size).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const mask = Buffer.alloc(size * size * 3);
  for (let i = 0; i < size * size; i++) {
    const [r, g, b] = [data[i * 3]!, data[i * 3 + 1]!, data[i * 3 + 2]!];
    const level = r / 250;
    const near = PAINTED.map(([pr, pg, pb]) => Math.hypot(r - pr * level, (g - pg * level) * 1.2, b - pb * level));
    const best = near.indexOf(Math.min(...near));
    if (r > 180 && near[best]! < 46) mask[i * 3 + best] = 255;
  }
  await sharp(picture).resize(size, size).webp({ quality: 90 }).toFile(join(out, 'cat-paint.webp'));
  await sharp(mask, { raw: { width: size, height: size, channels: 3 } }).blur(0.8).webp({ quality: 95, smartSubsample: true }).toFile(join(out, 'cat-mask.webp'));
  material.setBaseColorTexture(null).setMetallicRoughnessTexture(null).setRoughnessFactor(0.85).setMetallicFactor(0);
  await doc.transform(resample(), prune({ keepLeaves: true, keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(join(out, 'cat.glb'), doc);
}

async function buildSubmarine(): Promise<void> {
  const doc = await io.read(submarineFile);
  await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 86 }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(join(out, 'submarine.glb'), doc);
}

await Promise.all([buildCat(), buildSubmarine()]);
for (const file of ['cat.glb', 'cat-paint.webp', 'cat-mask.webp', 'submarine.glb']) console.log(file, `${(statSync(join(out, file)).size / 1024).toFixed(0)} KB`);
