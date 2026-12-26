import * as THREE from 'three';
import type { GameName } from '../save/save';
import { isPlot, JETTY, outside, PLOT_SIZES, POND_SIZE, type House, type Land, type Pose, type Start } from './land';

export type Door = GameName | House | 'shop' | 'album' | 'treasures' | 'lighthouse' | 'out';

export interface Way {
  id: Door;
  at: THREE.Vector3;
  sign: THREE.Vector3;
  reach: number;
  within?: number;
  touch?: THREE.Sphere;
}

export interface Entry extends Way {
  leave: Start;
}

const PIER = { step: 9.2, back: 7.6, sub: 3.2 };

export const subSpot = (land: Land): { x: number; z: number } => outside(land.jetty, PIER.sub, PIER.step);

export function entries(land: Land, games: readonly GameName[]): Entry[] {
  const { jetty, pond, lighthouse } = land;
  const flat = ({ x, z }: { x: number; z: number }, y = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const above = ({ x, z }: { x: number; z: number }, up: number): THREE.Vector3 => new THREE.Vector3(x, Math.max(0, land.height(x, z)) + up, z);
  const from = (pose: Pose, x: number, z: number): Start => ({ ...outside(pose, x, z), yaw: pose.turn, facing: pose.turn });

  const enter = (game: GameName): Entry[] => {
    if (isPlot(game)) {
      const plot = land.plots.find((p) => p.id === game);
      if (!plot) return [];
      const front = plot.d / 2;
      return [{ id: game, at: flat(outside(plot, 0, front + 1.05)), sign: above(plot, PLOT_SIZES[game].tall + (game === 'garden' ? 1.4 : 0.5)), reach: game === 'garden' ? 2.3 : 1.9, leave: from(plot, 0, front + 1.7) }];
    }
    switch (game) {
      case 'dive':
        return [{ id: 'dive', at: flat(outside(jetty, 0, PIER.step), JETTY.top), sign: flat(subSpot(land), 2.35), reach: 2.6, leave: { ...outside(jetty, 0, PIER.back), yaw: jetty.turn, facing: jetty.turn + Math.PI } }];
      case 'dash': {
        const { ride } = land.plan;
        if (!ride) return [];
        const [x, z] = ride.swim;
        const turn = Math.atan2(ride.x - x, ride.z - z);
        const far = Math.hypot(ride.x - x, ride.z - z);
        return [{ id: 'dash', at: flat(ride), sign: flat({ x, z }, 2.1), reach: 2.6, leave: { ...outside({ x, z, turn }, 0, far + 1.8), yaw: turn + Math.PI, facing: turn } }];
      }
      case 'potion': {
        const [cottage] = land.houses;
        const spot = outside(cottage!, -2.95, 3.5);
        return [{ id: 'potion', at: flat(spot), sign: above(spot, 2.1), reach: 1.6, leave: from(cottage!, -2.6, 4.4) }];
      }
      case 'stones':
        return [{ id: 'stones', at: flat(outside(pond, 0, POND_SIZE + 1.5)), sign: flat(pond, 1.9), reach: 1.7, leave: from(pond, 0, POND_SIZE + 2.1) }];
    }
  };

  return [
    ...games.flatMap(enter),
    { id: 'lighthouse', at: flat(outside(lighthouse, 0, 2.7)), sign: above(lighthouse, 5), reach: 1.5, leave: from(lighthouse, 0, 3.4) },
    ...land.houses.map((house): Entry => {
      const front = house.d / 2 - 0.3;
      return { id: house.id, reach: 1.25, within: 9, at: flat(outside(house, -1, front + 0.9)), sign: flat(outside(house, -1, front + 0.2), land.height(house.x, house.z) + 3), leave: from(house, -1, front + 1.7) };
    }),
  ];
}
