import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export interface Spot {
  x: number;
  y?: number;
  z: number;
  turn: number;
  size: number;
  tint?: THREE.ColorRepresentation;
  way?: THREE.Quaternion;
}

interface Part {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  matrix: THREE.Matrix4;
}

export const breeze = { uBreeze: { value: 0 } };
const models = new Map<string, Part[]>();

function prepare(material: THREE.MeshStandardMaterial): void {
  if (material.userData.ready) return;
  material.userData.ready = true;
  material.userData.shared = true;
  material.metalness = 0;
  const leafy = /^Leaves_|^Leaf_/.test(material.name);
  const grass = material.name === 'Grass';
  const plant = material.name === 'Leaves' || material.name === 'Flowers';
  if (leafy || grass || plant) {
    material.side = THREE.DoubleSide;
    material.transparent = false;
    material.alphaTest = grass ? 0 : 0.5;
    material.roughness = 0.9;
  }
  if (grass) material.map = null;
  material.vertexColors = false;
  if (/^Bark/.test(material.name)) material.color.setRGB(1.9, 1.55, 1.45);
  if (/Rock/.test(material.name)) material.color.setRGB(1.75, 1.6, 1.7);
  if (material.name === 'Mushrooms') {
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `float light = dot(diffuseColor.rgb, vec3(0.333));
        float cap = step(0.235, vMapUv.x) * step(vMapUv.x, 0.465) * step(0.14, vMapUv.y) * step(vMapUv.y, 0.41);
        #if defined(USE_COLOR) || defined(USE_INSTANCING_COLOR)
          diffuseColor.rgb = mix(vec3(1.0, 0.93, 0.82) * clamp(light * 4.0, 0.55, 1.05), vColor.rgb * clamp(0.55 + light * 1.7, 0.6, 1.2), cap);
        #endif`,
      );
    };
    material.customProgramCacheKey = () => 'nature-mushroom';
  }
  if (!leafy && !grass && !plant) return;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, breeze);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uBreeze;\nvarying float vTall;')
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        vTall = mvPosition.y;
        float gust = sin(uBreeze * 1.7 + mvPosition.x * 0.6 + mvPosition.z * 0.45) + 0.5 * sin(uBreeze * 3.9 + mvPosition.x * 1.9);
        mvPosition.xz += gust * ${leafy ? '0.028' : '0.05 * clamp(mvPosition.y, 0.0, 1.0)'};
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`,
      );
    const shade = grass ? 'diffuseColor.rgb *= mix(0.72, 1.28, smoothstep(0.0, 0.42, vTall));' : leafy ? 'diffuseColor.rgb *= mix(0.86, 1.14, smoothstep(1.0, 6.0, vTall));' : 'diffuseColor.rgb *= 1.25;';
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTall;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${shade}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${leafy ? '0.34' : '0.14'};`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.55));');
  };
  material.customProgramCacheKey = () => `nature-${leafy ? 'leaf' : grass ? 'grass' : 'plant'}`;
}

export async function loadNature(): Promise<void> {
  const file = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}art/nature.glb`);
  file.scene.updateMatrixWorld(true);
  for (const group of file.scene.children) {
    const parts: Part[] = [];
    group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const material = object.material as THREE.MeshStandardMaterial;
      prepare(material);
      object.geometry.deleteAttribute('color');
      object.geometry.userData.shared = true;
      parts.push({ geometry: object.geometry as THREE.BufferGeometry, material, matrix: object.matrixWorld.clone() });
    });
    models.set(group.name, parts);
  }
}

export function plant(name: string, spots: Spot[], shadows = true): THREE.Group {
  const parts = models.get(name);
  if (!parts) throw new Error(`No nature model called ${name}`);
  const group = new THREE.Group();
  const place = new THREE.Object3D();
  const tint = new THREE.Color();
  for (const { geometry, material, matrix } of parts) {
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
    const dyed = /^Leaves_|^Leaf_|^Grass|^Mushrooms/.test(material.name);
    spots.forEach((spot, i) => {
      place.position.set(spot.x, spot.y ?? 0, spot.z);
      if (spot.way) place.quaternion.copy(spot.way);
      else place.rotation.set(0, spot.turn, 0);
      place.scale.setScalar(spot.size);
      place.updateMatrix();
      mesh.setMatrixAt(i, place.matrix.multiply(matrix));
      if (dyed) mesh.setColorAt(i, tint.set(spot.tint ?? 0x7fd84f));
    });
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}
