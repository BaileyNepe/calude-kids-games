import * as THREE from 'three';
import { loadCats } from './cat';
import { loadFish } from './fish';
import { loadNature } from './nature';
import { loadPeople } from './people';
import { loadPlaces } from './places';
import { loadSubmarine } from './submarine';

export async function loadArt(renderer: THREE.WebGLRenderer, onStep: (done: number) => void = () => undefined): Promise<void> {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  const jobs = [loadPeople(renderer), loadNature(), loadFish(), loadCats(renderer), loadPlaces(), loadSubmarine(), document.fonts.load("96px 'Londrina Solid'", 'a×'), document.fonts.load('bold 96px Andika')];
  let done = 0;
  await Promise.all(jobs.map((job) => job.then(() => onStep(++done / jobs.length))));
}
