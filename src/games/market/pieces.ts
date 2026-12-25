import * as THREE from 'three';
import { price, type Good } from './orders';

const INK = '#2b2350';
const CASH: Record<number, { face: string; edge: number }> = {
  10: { face: '#e8a06a', edge: 0xb4693a },
  20: { face: '#dfe5ee', edge: 0x9aa6ba },
  50: { face: '#dfe5ee', edge: 0x9aa6ba },
  100: { face: '#ffd968', edge: 0xd49a1c },
  200: { face: '#ffd968', edge: 0xd49a1c },
  500: { face: '#ffb27a', edge: 0xe88a48 },
  1000: { face: '#8fc6ff', edge: 0x5a9be0 },
  2000: { face: '#9be0a8', edge: 0x58b56c },
};
const COIN_SIZE: Record<number, number> = { 10: 0.17, 20: 0.185, 50: 0.205, 100: 0.19, 200: 0.215 };

const matt = (color: number, roughness = 0.7): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness });

function turned(profile: [number, number][], color: number): THREE.Mesh {
  return new THREE.Mesh(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 28), matt(color, 0.5));
}

function stalk(y: number, tall: number): THREE.Mesh {
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, tall, 8), matt(0x7a4a2c));
  stick.position.y = y + tall / 2;
  return stick;
}

function leaf(x: number, y: number, turn: number, size: number): THREE.Mesh {
  const blade = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 8), matt(0x5cc04a));
  blade.scale.set(1, 0.22, 0.5);
  blade.position.set(x, y, 0);
  blade.rotation.set(0, turn, 0.35);
  return blade;
}

const SHAPES: Record<Good, () => THREE.Object3D[]> = {
  apple: () => [turned([[0, 0.02], [0.09, 0], [0.16, 0.06], [0.19, 0.16], [0.165, 0.26], [0.09, 0.3], [0.03, 0.27], [0, 0.26]], 0xff4f5e), stalk(0.26, 0.09), leaf(0.06, 0.34, 0.3, 0.06)],
  pear: () => [turned([[0, 0.01], [0.1, 0], [0.17, 0.07], [0.175, 0.15], [0.12, 0.26], [0.08, 0.34], [0.045, 0.39], [0, 0.4]], 0xb6dc4a), stalk(0.38, 0.08), leaf(0.05, 0.45, -0.4, 0.05)],
  cupcake: () => {
    const top = turned([[0.17, 0.09], [0.19, 0.13], [0.17, 0.2], [0.11, 0.25], [0, 0.27]], 0xe9a45c);
    const base = turned([[0, 0], [0.15, 0], [0.18, 0.04], [0.18, 0.09]], 0xffe3b0);
    const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), matt(0xff4f7b, 0.4));
    cherry.position.y = 0.29;
    return [base, top, cherry];
  },
  carrot: () => {
    const root = turned([[0, -0.2], [0.03, -0.17], [0.07, 0], [0.095, 0.15], [0.07, 0.19], [0, 0.2]], 0xff8b3d);
    const greens = [-0.05, 0, 0.05].map((x, i) => {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.17, 8), matt(0x5cc04a));
      blade.position.set(x, 0.26, 0);
      blade.rotation.z = (1 - i) * 0.35;
      return blade;
    });
    const all = new THREE.Group();
    all.add(root, ...greens);
    all.rotation.set(-Math.PI / 2, 0, 0.35);
    all.position.set(0, 0.095, 0.04);
    return [all];
  },
};

function face(cents: number, w: number, h: number): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round((256 * w) / h);
  canvas.height = 256;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = CASH[cents]!.face;
  pen.fillRect(0, 0, canvas.width, 256);
  if (cents > 200) {
    pen.strokeStyle = '#ffffff';
    pen.lineWidth = 12;
    pen.strokeRect(18, 18, canvas.width - 36, 220);
  }
  pen.fillStyle = INK;
  pen.font = `bold ${cents > 200 ? 130 : 116}px Andika, sans-serif`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(price(cents), canvas.width / 2, 134);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.55 });
}

function cash(cents: number): THREE.Object3D {
  const { edge } = CASH[cents]!;
  if (cents > 200) {
    const [w, d] = [0.5, 0.29];
    const side = matt(edge);
    const note = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), [side, side, face(cents, w, d), side, side, side]);
    note.position.y = 0.01;
    return note;
  }
  const r = COIN_SIZE[cents]!;
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 32), [matt(edge, 0.4), face(cents, 1, 1), matt(edge, 0.4)]);
  coin.rotation.y = Math.PI / 2;
  coin.position.y = 0.025;
  const upright = new THREE.Group();
  upright.add(coin);
  return upright;
}

export class Pieces {
  private readonly made = new Map<Good | number, THREE.Group>();

  one(kind: Good | number): THREE.Group {
    let model = this.made.get(kind);
    if (!model) {
      model = new THREE.Group();
      model.add(...(typeof kind === 'number' ? [cash(kind)] : SHAPES[kind]()));
      model.traverse((o) => (o.castShadow = o.receiveShadow = true));
      this.made.set(kind, model);
    }
    return model.clone();
  }

  dispose(): void {
    for (const model of this.made.values()) {
      model.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        (o.geometry as THREE.BufferGeometry).dispose();
        for (const material of [o.material].flat() as THREE.MeshStandardMaterial[]) {
          material.map?.dispose();
          material.dispose();
        }
      });
    }
  }
}

