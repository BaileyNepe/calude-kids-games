import type { Document, Transform } from '@gltf-transform/core';
import { simplifyPrimitive, weldPrimitive } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

export function slim(ratioFor: (mesh: string, material: string) => number, error = 0.004): Transform {
  return async (doc: Document) => {
    await MeshoptSimplifier.ready;
    const count = (): number => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices()?.getCount() ?? 0) / 3, 0);
    const before = count();
    for (const mesh of doc.getRoot().listMeshes()) {
      for (const part of mesh.listPrimitives()) {
        const ratio = ratioFor(mesh.getName(), part.getMaterial()?.getName() ?? '');
        if (ratio >= 1) continue;
        weldPrimitive(part);
        simplifyPrimitive(part, { simplifier: MeshoptSimplifier, ratio, error });
      }
    }
    console.log(`slimmed ${Math.round(before)} to ${Math.round(count())} triangles`);
  };
}
