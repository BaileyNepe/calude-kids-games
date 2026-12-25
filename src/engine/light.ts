import * as THREE from 'three';
import type { Theme } from '../island/themes';
import { shared } from './shared';

export interface Daylight {
  sun: THREE.DirectionalLight;
  dispose(): void;
}

function skyDome(top: number, horizon: number, ground: number): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(400, 32, 24);
  const place = geometry.getAttribute('position');
  const colours = new Float32Array(place.count * 3);
  const [a, b, c] = [new THREE.Color(top), new THREE.Color(horizon), new THREE.Color(ground)];
  const mixed = new THREE.Color();
  for (let i = 0; i < place.count; i++) {
    const h = place.getY(i) / 400;
    if (h >= 0) mixed.lerpColors(b, a, Math.pow(h, 0.55));
    else mixed.lerpColors(b, c, Math.min(1, -h * 5));
    mixed.toArray(colours, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const dome = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }));
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  return dome;
}

function sky({ top, low, glow, cloud, shade, stars }: Theme['sky']): THREE.Mesh {
  const tint = (color: number): { value: THREE.Color } => ({ value: new THREE.Color(color) });
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTime: shared.uTime, uTop: tint(top), uLow: tint(low), uGlow: tint(glow), uCloud: tint(cloud), uShade: tint(shade), uStars: { value: stars } },
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }',
    fragmentShader: `
      varying vec3 vWay;
      uniform float uTime; uniform float uStars;
      uniform vec3 uTop; uniform vec3 uLow; uniform vec3 uGlow; uniform vec3 uCloud; uniform vec3 uShade;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) { float s = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      void main() {
        vec3 way = normalize(vWay);
        float h = max(way.y, 0.0);
        vec3 color = mix(uLow, uTop, pow(h, 0.5));
        color = mix(uGlow, color, smoothstep(0.0, 0.13, h));
        vec2 grid = vec2(atan(way.x, way.z) * 26.0, way.y * 34.0);
        vec2 spot = floor(grid);
        float dice = hash(spot);
        float glint = smoothstep(0.16, 0.0, length(fract(grid) - 0.5 + 0.3 * vec2(hash(spot + 3.1) - 0.5, hash(spot + 7.7) - 0.5)));
        color += uStars * step(0.80, dice) * glint * (0.65 + 0.35 * sin(uTime * 2.0 + dice * 80.0)) * smoothstep(0.03, 0.25, h);
        vec2 at = way.xz / (h + 0.22) * 1.35 + uTime * 0.006;
        float thick = fbm(at);
        float cloud = smoothstep(0.50, 0.66, thick) * smoothstep(0.02, 0.16, h);
        float lit = smoothstep(0.0, 0.16, thick - fbm(at + vec2(0.10, 0.13)) + 0.08);
        color = mix(color, mix(uShade, uCloud, lit), cloud * 0.95);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 24), material);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  return dome;
}

export function daylight(scene: THREE.Scene, renderer: THREE.WebGLRenderer, reach: number, theme: Theme): Daylight {
  const probe = new THREE.Scene();
  const glow = skyDome(0xa9d4ff, 0xfff3ea, 0xe9d9cf);
  probe.add(glow);
  const maker = new THREE.PMREMGenerator(renderer);
  const light = maker.fromScene(probe, 0.02, 1, 1000);
  maker.dispose();
  glow.geometry.dispose();
  (glow.material as THREE.Material).dispose();
  scene.environment = light.texture;
  scene.environmentIntensity = 0.95;
  scene.add(sky(theme.sky));

  const sun = new THREE.DirectionalLight(theme.sun.color, theme.sun.strength);
  sun.position.set(8, 14, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const cam = sun.shadow.camera;
  cam.left = cam.bottom = -reach;
  cam.right = cam.top = reach;
  cam.near = 1;
  cam.far = 80;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  return { sun, dispose: () => light.dispose() };
}
