import * as THREE from 'three';
import type { CarMaterialLibrary } from './materials';
import type { CarStats } from './types';
import { buildGreenhouseGroups, buildLowerBodyGroup } from './geometry/bodyBuilder';
import {
  buildActiveSpoilerGroup,
  buildCabinInteriorGroup,
  buildFrontFasciaGroup,
  buildMatrixHeadlightsGroup,
  buildMirrorsAndHandlesGroup,
  buildRearAssemblies,
} from './geometry/detailsBuilder';
import { buildWheelsAssembly, type WheelAssemblyHandle } from './geometry/wheelsBuilder';

export interface ExplodablePart {
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
}

export interface SportbackCarRig {
  root: THREE.Group;
  wheels: WheelAssemblyHandle[];
  steeringWheel: THREE.Group;
  spoilerBladePivot: THREE.Group;
  spoilerBaseY: number;
  explodableParts: ExplodablePart[];
  stats: CarStats;
  dispose: () => void;
}

/**
 * Assembles the complete 12-part hierarchical Widebody Sportback 3D concept car
 * pivoted at bottom-center (Y = 0.00 flush on studio ground), following
 * Khronos glTF 2.0 CarConcept.glb node & PBR material conventions.
 */
export function buildSportbackCar(materials: CarMaterialLibrary): SportbackCarRig {
  const root = new THREE.Group();
  root.name = 'Sportback_Concept_Car';

  const { bodyLowerGroup, underbodyGroup } = buildLowerBodyGroup(materials);
  const { roofGroup, glassGroup } = buildGreenhouseGroups(materials);
  const frontFasciaGroup = buildFrontFasciaGroup(materials);
  const headlightsGroup = buildMatrixHeadlightsGroup(materials);
  const { rearLightGroup, rearDiffuserGroup } = buildRearAssemblies(materials);
  const { spoilerContainer, spoilerBladePivot } = buildActiveSpoilerGroup(materials);
  const mirrorsGroup = buildMirrorsAndHandlesGroup(materials);
  const { interiorGroup, steeringWheel } = buildCabinInteriorGroup(materials);
  const { wheelsGroup, wheels } = buildWheelsAssembly(materials);

  const subAssemblies: Array<{ obj: THREE.Object3D; offset: [number, number, number] }> = [
    { obj: bodyLowerGroup, offset: [0, 0.24, 0] },
    { obj: roofGroup, offset: [0, 0.72, -0.06] },
    { obj: glassGroup, offset: [0, 0.96, 0.04] },
    { obj: frontFasciaGroup, offset: [0, 0.08, 0.68] },
    { obj: headlightsGroup, offset: [0, 0.28, 0.56] },
    { obj: rearLightGroup, offset: [0, 0.30, -0.56] },
    { obj: rearDiffuserGroup, offset: [0, -0.05, -0.62] },
    { obj: spoilerContainer, offset: [0, 0.54, -0.44] },
    { obj: mirrorsGroup, offset: [0, 0.42, 0.12] },
    { obj: interiorGroup, offset: [0, 0.04, 0] },
    { obj: underbodyGroup, offset: [0, -0.18, 0] },
  ];

  const explodableParts: ExplodablePart[] = [];
  for (const item of subAssemblies) {
    root.add(item.obj);
    explodableParts.push({
      object: item.obj,
      basePos: item.obj.position.clone(),
      explodeOffset: new THREE.Vector3(...item.offset),
    });
  }

  // Wheels explode radially individually
  root.add(wheelsGroup);
  for (const w of wheels) {
    explodableParts.push({
      object: w.root,
      basePos: (w.root.userData.basePos as THREE.Vector3).clone(),
      explodeOffset: (w.root.userData.explodeOffset as THREE.Vector3).clone(),
    });
  }

  // Compute accurate mesh & triangle telemetry for the studio spec inspector
  let meshCount = 0;
  let triangleCount = 0;
  root.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      meshCount += 1;
      const geo = node.geometry;
      if (geo.index) {
        triangleCount += Math.floor(geo.index.count / 3);
      } else if (geo.attributes.position) {
        triangleCount += Math.floor(geo.attributes.position.count / 3);
      }
    }
  });

  const stats: CarStats = {
    partCount: subAssemblies.length + 1, // 12 hierarchical glTF groups
    meshCount,
    triangleCount,
    extensions: [
      'KHR_materials_clearcoat',
      'KHR_materials_iridescence',
      'KHR_materials_transmission',
      'KHR_materials_emissive_strength',
      'KHR_materials_variants',
    ],
  };

  const dispose = () => {
    const geometries = new Set<THREE.BufferGeometry>();
    root.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        geometries.add(node.geometry);
      }
    });
    for (const g of geometries) g.dispose();
  };

  return {
    root,
    wheels,
    steeringWheel,
    spoilerBladePivot,
    spoilerBaseY: spoilerBladePivot.position.y,
    explodableParts,
    stats,
    dispose,
  };
}
