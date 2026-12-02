import * as THREE from 'three';
import type { CarMaterialLibrary } from '../materials';
import { CAR_DIMS } from './sportbackProfile';

export interface WheelAssemblyHandle {
  root: THREE.Group;
  steerPivot: THREE.Group | null;
  spinGroup: THREE.Group;
  isFront: boolean;
  side: 1 | -1;
}

/**
 * Builds a single 22" forged split-5-V-spoke concave RS performance wheel with
 * curved-profile rubber tire, cross-drilled carbon-ceramic brake rotor, and
 * stationary 6-piston fixed monoblock brake caliper (strictly debadged).
 *
 * Hierarchy matches Khronos glTF 2.0 automotive rigging conventions:
 * - Front wheels: Wheel_FL/FR (at axle center) -> Wheel_FL/FR_SteerPivot (Y-steer) -> Wheel_FL/FR_SpinGroup (X-roll) + Caliper_FL/FR
 * - Rear wheels:  Wheel_RL/RR (at axle center) -> Wheel_RL/RR_SpinGroup (X-roll) + Caliper_RL/RR
 */
function buildSingleWheel(
  name: string,
  cornerTag: string,
  side: 1 | -1,
  isFront: boolean,
  materials: CarMaterialLibrary,
  sharedGeos: {
    tireGeo: THREE.LatheGeometry;
    outerBarrelGeo: THREE.LatheGeometry;
    innerBarrelGeo: THREE.CylinderGeometry;
    spokeGeo: THREE.BoxGeometry;
    lugGeo: THREE.CylinderGeometry;
    centerCapGeo: THREE.CylinderGeometry;
    rotorFrontGeo: THREE.CylinderGeometry;
    rotorRearGeo: THREE.CylinderGeometry;
    rotorHatGeo: THREE.CylinderGeometry;
    caliperFrontGeo: THREE.ExtrudeGeometry;
    caliperRearGeo: THREE.ExtrudeGeometry;
  },
): WheelAssemblyHandle {
  const root = new THREE.Group();
  root.name = name;

  // Only front wheels have a steering knuckle pivot; rear wheels roll directly on the rear axle
  let steerPivot: THREE.Group | null = null;
  let knuckleParent: THREE.Group = root;
  if (isFront) {
    steerPivot = new THREE.Group();
    steerPivot.name = `${name}_SteerPivot`;
    root.add(steerPivot);
    knuckleParent = steerPivot;
  }

  const spinGroup = new THREE.Group();
  spinGroup.name = `${name}_SpinGroup`;

  // 1. Curved Low-Profile Performance Tire
  const tireMesh = new THREE.Mesh(sharedGeos.tireGeo, materials.tireRubber);
  tireMesh.name = `Tire_${cornerTag}`;
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  spinGroup.add(tireMesh);

  // 2. Forged Concave Rim Outer Lip & Dark Inner Barrel
  const rimBarrel = new THREE.Mesh(sharedGeos.outerBarrelGeo, materials.wheelAlloy);
  rimBarrel.name = `RimBarrel_${cornerTag}`;
  rimBarrel.castShadow = true;
  spinGroup.add(rimBarrel);

  const innerBarrel = new THREE.Mesh(sharedGeos.innerBarrelGeo, materials.wheelInnerBarrel);
  innerBarrel.name = `InnerBarrel_${cornerTag}`;
  spinGroup.add(innerBarrel);

  // 3. 5 Pairs of Bi-Color Machined-Face + Dark Titanium Pocket Split V-Spokes
  const numPairs = 5;
  const hubR = 0.062;
  const rimOuterR = 0.264;
  const hubX = side * 0.052;
  const rimX = side * 0.094;
  const upAxis = new THREE.Vector3(0, 1, 0);

  let spokeIdx = 1;
  for (let p = 0; p < numPairs; p++) {
    const baseAngle = (p / numPairs) * Math.PI * 2;
    for (const spreadSign of [-1, 1] as const) {
      const aHub = baseAngle + spreadSign * 0.10;
      const aRim = baseAngle + spreadSign * 0.25;

      const pStart = new THREE.Vector3(hubX, Math.cos(aHub) * hubR, Math.sin(aHub) * hubR);
      const pEnd = new THREE.Vector3(rimX, Math.cos(aRim) * rimOuterR, Math.sin(aRim) * rimOuterR);
      const dir = new THREE.Vector3().subVectors(pEnd, pStart);
      const len = dir.length();
      const mid = new THREE.Vector3().copy(pStart).addScaledVector(dir, 0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(upAxis, dir.clone().normalize());

      // Machined bright alloy outer face spoke
      const spoke = new THREE.Mesh(sharedGeos.spokeGeo, materials.wheelAlloy);
      spoke.name = `RimSpoke_${cornerTag}_${spokeIdx}`;
      spoke.scale.set(0.65, len / 0.212, 0.85);
      spoke.position.copy(mid).add(new THREE.Vector3(side * 0.008, 0, 0));
      spoke.quaternion.copy(quat);
      spoke.castShadow = true;
      spinGroup.add(spoke);

      // Wider dark titanium recessed inner spoke pocket (signature RS bi-color depth!)
      const pocket = new THREE.Mesh(sharedGeos.spokeGeo, materials.wheelSpokePocket);
      pocket.name = `RimPocket_${cornerTag}_${spokeIdx}`;
      pocket.scale.set(1.15, len / 0.212, 1.38);
      pocket.position.copy(mid).add(new THREE.Vector3(side * -0.008, 0, 0));
      pocket.quaternion.copy(quat);
      spinGroup.add(pocket);
      spokeIdx += 1;
    }
  }

  // 4. Debadged Geometric Center Cap & 5 Recessed Lug Bolts
  const centerCap = new THREE.Mesh(sharedGeos.centerCapGeo, materials.exteriorTrim);
  centerCap.name = `CenterCap_${cornerTag}`;
  centerCap.position.set(side * 0.056, 0, 0);
  spinGroup.add(centerCap);

  for (let l = 0; l < 5; l++) {
    const la = (l / 5) * Math.PI * 2 + 0.31;
    const lug = new THREE.Mesh(sharedGeos.lugGeo, materials.exhaustChrome);
    lug.name = `LugBolt_${cornerTag}_${l + 1}`;
    lug.position.set(side * 0.062, Math.cos(la) * 0.054, Math.sin(la) * 0.054);
    spinGroup.add(lug);
  }

  // 5. Cross-Drilled Carbon-Ceramic Brake Rotor + Ventilated Hat (coaxial with hub, rotates with wheel)
  const rotorX = side * 0.028;
  const rotorMesh = new THREE.Mesh(
    isFront ? sharedGeos.rotorFrontGeo : sharedGeos.rotorRearGeo,
    materials.brakeRotor,
  );
  rotorMesh.name = `CeramicRotor_${cornerTag}`;
  rotorMesh.position.set(rotorX, 0, 0);
  spinGroup.add(rotorMesh);

  const rotorHat = new THREE.Mesh(sharedGeos.rotorHatGeo, materials.wheelInnerBarrel);
  rotorHat.name = `RotorHat_${cornerTag}`;
  rotorHat.position.set(side * 0.038, 0, 0);
  spinGroup.add(rotorHat);

  knuckleParent.add(spinGroup);

  // 6. Stationary 6-Piston Monoblock Performance Brake Caliper (coaxial with rotor, identity node rotation)
  const caliperMesh = new THREE.Mesh(
    isFront ? sharedGeos.caliperFrontGeo : sharedGeos.caliperRearGeo,
    materials.brakeCaliper,
  );
  caliperMesh.name = `BrakeCaliper_${cornerTag}`;
  caliperMesh.position.set(rotorX, 0, 0);
  knuckleParent.add(caliperMesh);

  return { root, steerPivot, spinGroup, isFront, side };
}

/**
 * Builds all 4 RS performance wheels seated flush on Y = 0.00.
 */
export function buildWheelsAssembly(materials: CarMaterialLibrary): {
  wheelsGroup: THREE.Group;
  wheels: WheelAssemblyHandle[];
} {
  const wheelsGroup = new THREE.Group();
  // Origin-centered mount group intentionally avoids "Wheel" in its name so external
  // glTF scripts querying Wheel_* nodes only ever match the 4 axle-centered hubs.
  wheelsGroup.name = 'Chassis_AxleMount';

  const R = CAR_DIMS.wheelRadius; // 0.36 m
  const rimR = 0.278; // 22-inch low-profile proportion
  const halfW = CAR_DIMS.tireWidth * 0.5; // 0.145 m

  // Tire cross-section profile (Lathe revolves around Y, then we rotate Z by 90° so axle = X)
  const tirePts: THREE.Vector2[] = [
    new THREE.Vector2(rimR - 0.004, -halfW * 0.88),
    new THREE.Vector2(rimR + 0.025, -halfW * 0.98),
    new THREE.Vector2(R - 0.026, -halfW),
    new THREE.Vector2(R - 0.004, -halfW * 0.86),
    new THREE.Vector2(R, -halfW * 0.45),
    new THREE.Vector2(R, halfW * 0.45),
    new THREE.Vector2(R - 0.004, halfW * 0.86),
    new THREE.Vector2(R - 0.026, halfW),
    new THREE.Vector2(rimR + 0.025, halfW * 0.98),
    new THREE.Vector2(rimR - 0.004, halfW * 0.88),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 36);
  tireGeo.rotateZ(Math.PI / 2);

  // Outer forged rim lip ring profile
  const rimPts: THREE.Vector2[] = [
    new THREE.Vector2(rimR - 0.02, -halfW * 0.82),
    new THREE.Vector2(rimR + 0.002, -halfW * 0.86),
    new THREE.Vector2(rimR + 0.004, halfW * 0.86),
    new THREE.Vector2(rimR - 0.018, halfW * 0.88),
    new THREE.Vector2(rimR - 0.024, halfW * 0.72),
    new THREE.Vector2(rimR - 0.022, -halfW * 0.72),
  ];
  const outerBarrelGeo = new THREE.LatheGeometry(rimPts, 36);
  outerBarrelGeo.rotateZ(Math.PI / 2);

  const innerBarrelGeo = new THREE.CylinderGeometry(rimR - 0.022, rimR - 0.022, halfW * 1.55, 32, 1, true);
  innerBarrelGeo.rotateZ(Math.PI / 2);

  const spokeGeo = new THREE.BoxGeometry(0.022, 0.212, 0.026);
  const lugGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.026, 10);
  lugGeo.rotateZ(Math.PI / 2);

  const centerCapGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.028, 20);
  centerCapGeo.rotateZ(Math.PI / 2);

  const rotorFrontGeo = new THREE.CylinderGeometry(0.216, 0.216, 0.026, 36);
  rotorFrontGeo.rotateZ(Math.PI / 2);

  const rotorRearGeo = new THREE.CylinderGeometry(0.198, 0.198, 0.022, 36);
  rotorRearGeo.rotateZ(Math.PI / 2);

  const rotorHatGeo = new THREE.CylinderGeometry(0.088, 0.096, 0.034, 24);
  rotorHatGeo.rotateZ(Math.PI / 2);

  // Coaxial curved monoblock brake caliper arc geometry centered on the wheel axle (0, 0, 0)
  // Oriented in the YZ wheel plane at trailing side (-Z) so rotation.x orbits concentrically around the rotor
  const makeCaliperGeo = (arcR: number, thick: number, width: number) => {
    const s = new THREE.Shape();
    const a0 = -0.44;
    const a1 = 0.44;
    s.absarc(0, 0, arcR + thick * 0.5, a0, a1, false);
    s.absarc(0, 0, arcR - thick * 0.5, a1, a0, true);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    // Center strictly along extrusion thickness (Z) while keeping XY origin at the exact wheel axle
    g.translate(0, 0, -width * 0.5);
    g.rotateY(Math.PI / 2);
    return g;
  };

  // Front caliper straddles R=0.216 rotor on trailing-upper quadrant (-Z, +Y);
  // Rear caliper straddles R=0.198 rotor on leading-upper quadrant (+Z, +Y).
  // Baking these angles directly into geometry keeps every BrakeCaliper node at clean identity rotation.
  const caliperFrontGeo = makeCaliperGeo(0.200, 0.064, 0.036);
  caliperFrontGeo.rotateX(0.22);
  const caliperRearGeo = makeCaliperGeo(0.184, 0.056, 0.032);
  caliperRearGeo.rotateX(Math.PI - 0.22);

  const sharedGeos = {
    tireGeo,
    outerBarrelGeo,
    innerBarrelGeo,
    spokeGeo,
    lugGeo,
    centerCapGeo,
    rotorFrontGeo,
    rotorRearGeo,
    rotorHatGeo,
    caliperFrontGeo,
    caliperRearGeo,
  };

  const placements: Array<{
    name: string;
    cornerTag: string;
    side: 1 | -1;
    z: number;
    isFront: boolean;
  }> = [
    { name: 'Wheel_FL', cornerTag: 'FL', side: 1, z: CAR_DIMS.zFrontAxle, isFront: true },
    { name: 'Wheel_FR', cornerTag: 'FR', side: -1, z: CAR_DIMS.zFrontAxle, isFront: true },
    { name: 'Wheel_RL', cornerTag: 'RL', side: 1, z: CAR_DIMS.zRearAxle, isFront: false },
    { name: 'Wheel_RR', cornerTag: 'RR', side: -1, z: CAR_DIMS.zRearAxle, isFront: false },
  ];

  const wheels: WheelAssemblyHandle[] = [];
  for (const p of placements) {
    const handle = buildSingleWheel(p.name, p.cornerTag, p.side, p.isFront, materials, sharedGeos);
    handle.root.position.set(p.side * CAR_DIMS.wheelTrackHalf, CAR_DIMS.wheelRadius, p.z);
    // Store rest position & radial explode offset for exploded view inspection
    handle.root.userData.basePos = handle.root.position.clone();
    handle.root.userData.explodeOffset = new THREE.Vector3(
      p.side * 0.58,
      -0.02,
      p.isFront ? 0.24 : -0.24,
    );
    wheelsGroup.add(handle.root);
    wheels.push(handle);
  }

  return { wheelsGroup, wheels };
}
