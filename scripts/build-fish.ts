import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Document, NodeIO, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, meshopt, prune, resample, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { slim } from './slim';

const folder = join(resolve(process.argv[2] ?? ''), 'animated-fish/files/FBX');
if (!process.argv[2] || !existsSync(folder)) throw new Error('Usage: vite-node scripts/build-fish.ts <folder with the unpacked Quaternius packs>');
const out = resolve('public/art');
const work = mkdtempSync(join(tmpdir(), 'fish-'));

const log = execFileSync('blender', ['-b', '--factory-startup', '--disable-autoexec', '--python-exit-code', '1', '--python', resolve('scripts/smooth-fish.py'), '--', folder, work], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
console.log(log.split('\n').filter((line) => line.startsWith('fish ')).join('\n'));

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = new Document();
const scene = doc.createScene('fish');
for (const file of readdirSync(work).sort()) {
  const source = await io.read(join(work, file));
  const map = mergeDocuments(doc, source);
  for (const old of source.getRoot().listScenes()) {
    for (const child of old.listChildren()) scene.addChild(map.get(child) as Node);
    (map.get(old) as typeof scene).dispose();
  }
}
rmSync(work, { recursive: true });
await doc.transform(unpartition(), resample(), slim(() => 0.3, 0.004), prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
mkdirSync(out, { recursive: true });
await io.write(join(out, 'fish.glb'), doc);
console.log(`fish.glb: ${(statSync(join(out, 'fish.glb')).size / 1024).toFixed(0)} KB, moves: ${doc.getRoot().listAnimations().map((a) => a.getName()).join(', ')}`);
