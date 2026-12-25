import * as THREE from 'three';

export interface Ink {
  color?: string;
  edge?: string;
  fill?: string;
  border?: string;
  font?: 'title' | 'plain';
}

const FONTS = { title: "'Londrina Solid', sans-serif", plain: "Andika, sans-serif" };

export function writing(text: string, height: number, { color = '#ffffff', edge = '#2b2350', fill, border, font = 'title' }: Ink = {}): THREE.Sprite {
  const size = 96;
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d')!;
  const face = `${font === 'title' ? '' : 'bold '}${size}px ${FONTS[font]}`;
  pen.font = face;
  const pad = fill ? 40 : 18;
  canvas.width = Math.ceil(pen.measureText(text).width) + pad * 2;
  canvas.height = Math.ceil(size * 1.25) + (fill ? 18 : 0);
  pen.font = face;
  pen.textBaseline = 'middle';
  pen.lineJoin = 'round';
  const middle = canvas.height / 2;
  if (fill) {
    pen.beginPath();
    pen.roundRect(6, 6, canvas.width - 12, canvas.height - 12, canvas.height / 2.6);
    pen.fillStyle = fill;
    pen.fill();
    pen.lineWidth = 9;
    pen.strokeStyle = border ?? edge;
    pen.stroke();
  } else {
    pen.lineWidth = 18;
    pen.strokeStyle = edge;
    pen.strokeText(text, pad, middle);
  }
  pen.fillStyle = color;
  pen.fillText(text, pad, middle);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
  return sprite;
}

export function erase(sprite: THREE.Sprite): void {
  sprite.material.map?.dispose();
  sprite.material.dispose();
  sprite.removeFromParent();
}
