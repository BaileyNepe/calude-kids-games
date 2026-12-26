import { useMemo, type ReactNode } from 'react';
import { makeRng, range } from '../engine/math';
import { PLANS, type Plan } from '../island/plans';
import { themeFor } from '../island/themes';
import { outline } from './outline';

const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
const TREES = 46;

function drawMap(plan: Plan, seed: number): { sand: ReturnType<typeof outline>; shallow: string; grass: string; trees: [number, number, number, number][] } {
  const rng = makeRng(seed * 31 + 7);
  const sand = outline(plan.shore, 0);
  const busy = [plan.pond, plan.lighthouse, ...Object.values(plan.houses), ...Object.values(plan.plots)];
  const trees: [number, number, number, number][] = [];
  for (let tries = 0; tries < 900 && trees.length < TREES; tries++) {
    const [x, z] = [range(rng, sand.west, sand.east), range(rng, sand.north, sand.south)];
    const crag = plan.crag && Math.hypot(x - plan.crag.x, z - plan.crag.z) < plan.crag.r + 1;
    if (plan.shore(x, z) < 4 || crag || busy.some((b) => Math.hypot(b.x - x, b.z - z) < 5.6) || trees.some(([a, b]) => Math.hypot(a - x, b - z) < 4)) continue;
    trees.push([x, z, range(rng, 1.5, 2.3), Math.floor(rng() * 12)]);
  }
  return { sand, shallow: outline(plan.shore, -3.4).path, grass: outline(plan.shore, 2.4).path, trees: trees.sort((a, b) => a[1] - b[1]) };
}

export function PlacePicture({ level }: { level: number }): ReactNode {
  const { land, sea, blossom, leaves, pines } = themeFor(level);
  const plan = PLANS[level - 1]!;
  const { sand, shallow, grass, trees } = useMemo(() => drawMap(plan, level), [plan, level]);
  const dyes = pines ? leaves : [...leaves, ...blossom];
  const { crag, pond, lighthouse, houses, plots, bridges = [], jetty } = plan;
  const boxed = (key: string, x: number, z: number, turn: number, w: number, d: number, fill: string): ReactNode => <rect key={key} x={-w / 2} y={-d / 2} width={w} height={d} rx="0.6" fill={fill} transform={`translate(${x} ${z}) rotate(${(-turn * 180) / Math.PI})`} />;
  return (
    <svg className="scene" viewBox={`${sand.west - 7} ${sand.north - 7} ${sand.east - sand.west + 14} ${sand.south - sand.north + 14}`} style={{ background: hex(sea.middle) }} aria-hidden="true">
      <path d={shallow} fill={hex(sea.shallow)} opacity="0.7" />
      <path d={sand.path} fill={hex(land.sand)} fillRule="evenodd" />
      <path d={grass} fill={hex(land.grass)} fillRule="evenodd" />
      {boxed('jetty', jetty.x + (Math.sin(jetty.turn) * jetty.long) / 2, jetty.z + (Math.cos(jetty.turn) * jetty.long) / 2, jetty.turn, 2.4, jetty.long, '#b98260')}
      {bridges.map(({ x, z, turn, w, d }, i) => boxed(`bridge-${i}`, x, z, turn, w, d, '#b98260'))}
      <circle cx={pond.x} cy={pond.z} r="3.5" fill={hex(sea.middle)} />
      {crag && <><circle cx={crag.x} cy={crag.z} r={crag.r} fill="#6d4a62" /><circle cx={crag.x} cy={crag.z} r={crag.r * 0.62} fill="#855a72" /><circle cx={crag.x} cy={crag.z} r={crag.r * 0.3} fill="#ff7a2e" /></>}
      {trees.map(([x, z, r, dye], i) => <circle key={i} cx={x} cy={z} r={r} fill={hex(dyes[dye % dyes.length]!)} stroke="#2b2350" strokeOpacity="0.16" strokeWidth="0.7" />)}
      {Object.entries(plots).map(([id, p]) => boxed(id, p.x, p.z, p.turn, 5, 4.4, '#fff'))}
      {Object.entries(houses).map(([id, p]) => boxed(id, p.x, p.z, p.turn, 4.6, 4.6, '#e8705f'))}
      <circle cx={lighthouse.x} cy={lighthouse.z} r="2.3" fill="#fff" stroke="#e8455f" strokeWidth="1.3" />
    </svg>
  );
}
