import * as THREE from 'three';
import { shared } from './shared';

export type Shape = 'dot' | 'star' | 'heart' | 'paper' | 'puff' | 'bubble';
const SHAPES: Shape[] = ['dot', 'star', 'heart', 'paper', 'puff', 'bubble'];

export interface Spark {
  at: THREE.Vector3;
  going?: [number, number, number];
  color: number;
  size: number;
  life: number;
  shape: Shape;
  pull?: number;
  drag?: number;
  grow?: number;
}

export class Particles {
  readonly object: THREE.Points;
  private next = 0;
  private readonly live: (Required<Omit<Spark, 'at' | 'shape'>> & { x: number; y: number; z: number; age: number })[];
  private readonly place: THREE.BufferAttribute;
  private readonly tint: THREE.BufferAttribute;
  private readonly look: THREE.BufferAttribute;
  private readonly color = new THREE.Color();

  constructor(private readonly most = 400) {
    const geometry = new THREE.BufferGeometry();
    this.place = new THREE.BufferAttribute(new Float32Array(most * 3), 3);
    this.tint = new THREE.BufferAttribute(new Float32Array(most * 3), 3);
    this.look = new THREE.BufferAttribute(new Float32Array(most * 3), 3);
    geometry.setAttribute('position', this.place);
    geometry.setAttribute('tint', this.tint);
    geometry.setAttribute('look', this.look);
    this.live = Array.from({ length: most }, () => ({ x: 0, y: 0, z: 0, going: [0, 0, 0], color: 0, size: 0, life: 1, age: 2, pull: 0, drag: 0, grow: 0 }));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uViewHeight: shared.uViewHeight },
      vertexShader: `
        attribute vec3 tint; attribute vec3 look;
        uniform float uViewHeight;
        varying vec3 vTint; varying float vAlpha; varying float vShape;
        void main() {
          vTint = tint; vAlpha = look.y; vShape = look.z;
          vec4 at = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * at;
          gl_PointSize = look.y <= 0.0 ? 0.0 : uViewHeight * look.x * projectionMatrix[1][1] * 0.5 / max(gl_Position.w, 0.1);
        }`,
      fragmentShader: `
        varying vec3 vTint; varying float vAlpha; varying float vShape;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float a = 0.0; vec3 color = vTint;
          if (vShape < 0.5) a = smoothstep(1.0, 0.8, length(p));
          else if (vShape < 1.5) a = smoothstep(1.0, 0.0, pow(abs(p.x), 0.5) + pow(abs(p.y), 0.5));
          else if (vShape < 2.5) {
            vec2 q = vec2(p.x * 1.15, -p.y * 1.15 + 0.15);
            float r = q.x * q.x + q.y * q.y - 0.5;
            a = smoothstep(0.03, -0.03, r * r * r - q.x * q.x * q.y * q.y * q.y);
          }
          else if (vShape < 3.5) a = step(abs(p.x), 0.8) * step(abs(p.y), 0.5);
          else if (vShape < 4.5) a = pow(smoothstep(1.0, 0.0, length(p)), 1.3) * 0.75;
          else {
            float d = length(p);
            a = smoothstep(1.0, 0.94, d) * (0.18 + 0.6 * smoothstep(0.6, 0.95, d) + smoothstep(0.28, 0.1, length(p - vec2(-0.35, -0.4))));
          }
          if (a * vAlpha < 0.01) discard;
          gl_FragColor = vec4(color, a * vAlpha);
          #include <colorspace_fragment>
        }`,
    });
    this.object = new THREE.Points(geometry, material);
    this.object.frustumCulled = false;
    this.object.renderOrder = 5;
  }

  add(spark: Spark): void {
    const i = this.next;
    this.next = (this.next + 1) % this.most;
    const { at, going = [0, 0, 0], pull = 0, drag = 0, grow = 0, color, size, life, shape } = spark;
    this.live[i] = { x: at.x, y: at.y, z: at.z, going: [...going], color, size, life, age: 0, pull, drag, grow };
    this.color.set(color).toArray(this.tint.array, i * 3);
    this.look.setZ(i, SHAPES.indexOf(shape));
    this.tint.needsUpdate = true;
  }

  burst(at: THREE.Vector3, count: number, colors: number[], shape: Shape, size: number, speed: number, life: number, pull = -3): void {
    for (let i = 0; i < count; i++) {
      const turn = Math.random() * Math.PI * 2;
      const up = Math.random() * 2 - 0.6;
      const push = speed * (0.4 + Math.random() * 0.6);
      this.add({ at, going: [Math.cos(turn) * push, up * push, Math.sin(turn) * push], color: colors[i % colors.length]!, size: size * (0.6 + Math.random() * 0.8), life: life * (0.6 + Math.random() * 0.6), shape, pull, drag: 1.4 });
    }
  }

  update(dt: number): void {
    this.live.forEach((p, i) => {
      if (p.age > p.life) return;
      p.age += dt;
      const slow = Math.exp(-p.drag * dt);
      p.going[1] += p.pull * dt;
      for (let k = 0; k < 3; k++) p.going[k]! *= slow;
      p.x += p.going[0] * dt;
      p.y += p.going[1] * dt;
      p.z += p.going[2] * dt;
      const t = p.age / p.life;
      this.place.setXYZ(i, p.x, p.y, p.z);
      this.look.setX(i, p.size * (1 + p.grow * t));
      this.look.setY(i, t >= 1 ? 0 : Math.min(1, t * 12) * Math.min(1, (1 - t) * 2.5));
    });
    this.place.needsUpdate = true;
    this.look.needsUpdate = true;
  }

  dispose(): void {
    this.object.geometry.dispose();
    (this.object.material as THREE.Material).dispose();
  }
}
