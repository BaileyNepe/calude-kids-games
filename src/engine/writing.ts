import * as THREE from 'three';
import { lowered } from '../maths/tools';

export interface Ink {
  color?: string;
  edge?: string;
  fill?: string;
  border?: string;
  font?: 'title' | 'plain';
}

const FONTS = { title: "'Londrina Solid', sans-serif", plain: "Andika, sans-serif" };

interface Bit {
  text: string;
  under?: string;
  raised?: boolean;
  wide: number;
}

const SPECIAL = /(\d+)\/(\d+)|[⁻⁰¹²³⁴-⁹]+/;

function bits(pen: CanvasRenderingContext2D, text: string, face: string, small: string, tiny: string): Bit[] {
  const width = (words: string, font: string): number => {
    pen.font = font;
    return pen.measureText(words).width;
  };
  const list: Bit[] = [];
  let rest = text;
  for (let hit = SPECIAL.exec(rest); hit; hit = SPECIAL.exec(rest)) {
    const raised = !hit[1];
    const before = raised ? rest.slice(0, hit.index) : rest.slice(0, hit.index).trimEnd();
    if (before) list.push({ text: before, wide: width(before, face) + (raised ? 2 : 10) });
    if (raised) list.push({ text: lowered(hit[0]), raised, wide: width(lowered(hit[0]), tiny) + 4 });
    else list.push({ text: hit[1]!, under: hit[2]!, wide: Math.max(width(hit[1]!, small), width(hit[2]!, small)) + 16 });
    rest = rest.slice(hit.index + hit[0].length);
  }
  if (rest) list.push({ text: rest, wide: width(rest, face) });
  return list;
}

export function writing(text: string, height: number, { color = '#ffffff', edge = '#2b2350', fill, border, font = 'title' }: Ink = {}): THREE.Sprite {
  const size = 96;
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d')!;
  const [face, small, tiny] = [size, size * 0.72, size * 0.66].map((px) => `${font === 'title' ? '' : 'bold '}${px}px ${FONTS[font]}`) as [string, string, string];
  const parts = bits(pen, text, face, small, tiny);
  const stacked = parts.some((p) => p.under);
  const pad = fill ? (stacked ? 32 : 40) : 18;
  const plain = Math.ceil(size * 1.25) + (fill ? 18 : 0);
  canvas.width = Math.ceil(parts.reduce((sum, p) => sum + p.wide, 0)) + pad * 2;
  canvas.height = stacked ? Math.ceil(size * 1.65) + (fill ? 18 : 0) : plain;
  pen.textBaseline = 'middle';
  pen.lineJoin = 'round';
  const middle = canvas.height / 2;
  if (fill) {
    pen.beginPath();
    pen.roundRect(6, 6, canvas.width - 12, canvas.height - 12, plain / 2.6);
    pen.fillStyle = fill;
    pen.fill();
    pen.lineWidth = 9;
    pen.strokeStyle = border ?? edge;
    pen.stroke();
  }
  const put = (words: string, x: number, y: number): void => {
    if (!fill) {
      pen.lineWidth = 18;
      pen.strokeStyle = edge;
      pen.strokeText(words, x, y);
    }
    pen.fillStyle = color;
    pen.fillText(words, x, y);
  };
  let x = pad;
  for (const part of parts) {
    pen.font = part.under ? small : part.raised ? tiny : face;
    if (part.under) {
      const centre = x + part.wide / 2;
      pen.textAlign = 'center';
      put(part.text, centre, middle - size * 0.36);
      put(part.under, centre, middle + size * 0.42);
      pen.fillRect(x + 2, middle - 1, part.wide - 4, 7);
    } else {
      pen.textAlign = 'left';
      put(part.text, x, part.raised ? middle - size * 0.24 : middle);
    }
    x += part.wide;
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  const unit = height / plain;
  sprite.scale.set(unit * canvas.width, unit * canvas.height, 1);
  return sprite;
}

export function erase(sprite: THREE.Sprite): void {
  sprite.material.map?.dispose();
  sprite.material.dispose();
  sprite.removeFromParent();
}
