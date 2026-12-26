import * as THREE from 'three';
import { shared } from '../engine/shared';
import type { Land } from './land';
import type { Theme } from './themes';

const REACH = 64;

export function makeWater({ sea, sky }: Theme, under: Land | number): THREE.Mesh {
  const open = typeof under === 'number';
  const size = open ? 1 : 256;
  const tint = (color: number): { value: THREE.Color } => ({ value: new THREE.Color(color) });
  const data = new Uint16Array(size * size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) data[j * size + i] = THREE.DataUtils.toHalfFloat(open ? -under : under.height(((i + 0.5) / size - 0.5) * REACH * 2, ((j + 0.5) / size - 0.5) * REACH * 2));
  }
  const bed = new THREE.DataTexture(data, size, size, THREE.RedFormat, THREE.HalfFloatType);
  bed.minFilter = bed.magFilter = THREE.LinearFilter;
  bed.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: shared.uTime, uBed: { value: bed }, uReach: { value: REACH }, uDeep: { value: open ? under : 5 }, uShallow: tint(sea.shallow), uMiddle: tint(sea.middle), uBlue: tint(sea.deep), uGlow: tint(sky.glow) },
    vertexShader: `
      varying vec3 vAt; uniform float uTime;
      void main() {
        vec4 at = modelMatrix * vec4(position, 1.0);
        at.y += 0.045 * sin(at.x * 0.7 + uTime * 1.1) + 0.045 * sin(at.z * 0.9 - uTime * 0.9);
        vAt = at.xyz;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `
      varying vec3 vAt; uniform float uTime; uniform sampler2D uBed; uniform float uReach; uniform float uDeep;
      uniform vec3 uShallow; uniform vec3 uMiddle; uniform vec3 uBlue; uniform vec3 uGlow;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      vec2 cell(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); float a = 8.0; float b = 8.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(float(x), float(y)); float h = hash(i + g);
          vec2 o = 0.5 + 0.42 * sin(uTime * 0.9 + 6.28 * vec2(h, fract(h * 17.0)));
          float d = length(g + o - f);
          if (d < a) { b = a; a = d; } else if (d < b) b = d;
        }
        return vec2(a, b);
      }
      void main() {
        vec2 uv = vAt.xz / (uReach * 2.0) + 0.5;
        float inside = step(max(abs(uv.x - 0.5), abs(uv.y - 0.5)), 0.5);
        float depth = mix(uDeep, -texture2D(uBed, uv).r, inside);
        float far = length(vAt - cameraPosition);
        vec3 color = mix(uShallow, uMiddle, smoothstep(0.1, 1.4, depth));
        color = mix(color, uBlue, smoothstep(1.2, 4.6, depth));
        vec2 c = cell(vAt.xz * 0.55 + vec2(uTime * 0.05, 0.0) + noise(vAt.xz * 0.4) * 0.7);
        float web = smoothstep(0.10, 0.02, c.y - c.x) * (1.0 - smoothstep(10.0, 42.0, far));
        color += web * mix(0.14, 0.05, smoothstep(0.5, 4.0, depth));
        float glint = smoothstep(0.80, 0.92, noise(vAt.xz * vec2(1.6, 4.2) + vec2(uTime * 0.6, -uTime * 0.4))) * smoothstep(4.0, 26.0, far);
        color += glint * 0.22;
        float wobble = noise(vAt.xz * 1.3 + uTime * 0.25) * 0.10;
        float swash = 0.5 + 0.5 * sin(uTime * 0.8 + noise(vAt.xz * 0.12) * 6.0);
        float foam = smoothstep(0.075 + wobble + swash * 0.05, 0.05 + wobble + swash * 0.05, depth);
        float ring = depth - (0.24 + 0.10 * swash) - wobble * 0.8;
        foam = max(foam, smoothstep(0.022, 0.008, abs(ring)) * 0.75);
        color = mix(color, vec3(1.0), foam);
        float view = 1.0 - max(dot(normalize(cameraPosition - vAt), vec3(0.0, 1.0, 0.0)), 0.0);
        color = mix(color, vec3(0.72, 0.92, 1.0), pow(view, 5.0) * 0.55);
        color = mix(color, uGlow, smoothstep(90.0, 390.0, far));
        gl_FragColor = vec4(color, max(foam, mix(0.42, 0.93, smoothstep(0.0, 2.2, depth))));
        #include <colorspace_fragment>
      }`,
  });
  const plane = new THREE.PlaneGeometry(780, 780, 90, 90).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(plane, material);
  mesh.renderOrder = 1;
  mesh.addEventListener('dispose' as never, () => bed.dispose());
  return mesh;
}
