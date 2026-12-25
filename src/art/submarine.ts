import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

let model: THREE.Object3D | null = null;

function repaint(material: THREE.MeshStandardMaterial): void {
  material.roughness = 0.42;
  material.roughnessMap = null;
  const uniforms = {
    uHull: { value: new THREE.Color(0xff6f9f) },
    uTower: { value: new THREE.Color(0xffd23e) },
    uBand: { value: new THREE.Color(0xfffaf0) },
    uFins: { value: new THREE.Color(0x2fcfc4) },
    uGlass: { value: new THREE.Color(0x9ff2ff) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position * 0.95;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nuniform vec3 uHull; uniform vec3 uTower; uniform vec3 uBand; uniform vec3 uFins; uniform vec3 uGlass;')
      .replace(
        '#include <map_fragment>',
        `vec3 old = texture2D(map, vMapUv).rgb;
        float bright = dot(old, vec3(0.4, 0.45, 0.15));
        float warm = smoothstep(0.12, 0.3, (old.r - old.b) / max(old.r, 0.01));
        float tower = smoothstep(0.128, 0.136, vRest.y) * step(length(vRest.xz - vec2(0.0, 0.18)), 0.352);
        float fins = smoothstep(-0.60, -0.62, vRest.z);
        float band = smoothstep(0.02, 0.0, abs(vRest.z + 0.36) - 0.05) * (1.0 - tower);
        vec3 color = mix(mix(mix(uHull, uBand, band), uFins, fins), uTower, tower);
        color *= clamp(bright / 0.30, 0.35, 1.12);
        float glass = (1.0 - warm) * smoothstep(0.45, 0.6, bright) * tower * step(vRest.y, 0.62);
        color = mix(mix(vec3(bright) * 1.5, color, warm), uGlass, glass);
        diffuseColor.rgb = color;`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlass * glass * 0.55;');
  };
}

export async function loadSubmarine(): Promise<void> {
  const file = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}art/submarine.glb`);
  file.scene.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const material = part.material as THREE.MeshStandardMaterial;
    material.metalness = 0;
    material.metalnessMap = null;
    material.userData.shared = true;
    repaint(material);
    part.geometry.userData.shared = true;
    part.castShadow = part.receiveShadow = true;
  });
  model = file.scene;
}

export function makeSubmarine(size = 1): THREE.Group {
  if (!model) throw new Error('loadSubmarine has to finish first');
  const group = new THREE.Group();
  const body = model.clone();
  body.scale.setScalar(size);
  group.add(body);
  return group;
}
