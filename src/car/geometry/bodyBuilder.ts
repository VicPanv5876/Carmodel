import * as THREE from 'three';
import type { CarMaterialLibrary } from '../materials';
import {
  CAR_DIMS,
  beltYAt,
  bodyHalfWidthAt,
  buildLongitudinalStations,
  roofCenterYAt,
  roofHalfWidthAt,
  sampleLowerBodySection,
} from './sportbackProfile';

/**
 * Helper to create a smooth outward-facing lofted BufferGeometry from a 2D grid of points [u][v].
 */
function buildLoftGeometry(
  grid: Array<Array<{ x: number; y: number; z: number }>>,
  flipWinding: boolean,
): THREE.BufferGeometry {
  const numU = grid.length;
  const numV = grid[0].length;
  const positions = new Float32Array(numU * numV * 3);
  const uvs = new Float32Array(numU * numV * 2);

  let pOff = 0;
  let uvOff = 0;
  for (let u = 0; u < numU; u++) {
    const uNorm = u / Math.max(1, numU - 1);
    for (let v = 0; v < numV; v++) {
      const pt = grid[u][v];
      positions[pOff++] = pt.x;
      positions[pOff++] = pt.y;
      positions[pOff++] = pt.z;
      uvs[uvOff++] = uNorm * 4.0;
      uvs[uvOff++] = (v / Math.max(1, numV - 1)) * 2.0;
    }
  }

  const indices: number[] = [];
  for (let u = 0; u < numU - 1; u++) {
    for (let v = 0; v < numV - 1; v++) {
      const i00 = u * numV + v;
      const i10 = (u + 1) * numV + v;
      const i01 = u * numV + (v + 1);
      const i11 = (u + 1) * numV + (v + 1);

      if (!flipWinding) {
        indices.push(i00, i01, i11);
        indices.push(i00, i11, i10);
      } else {
        indices.push(i00, i11, i01);
        indices.push(i00, i10, i11);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Creates a razor-thin dark automotive body panel shut-line tube hugging exact 3D points. */
function makeShutLine(
  points: THREE.Vector3[],
  material: THREE.Material,
  name: string,
  radius = 0.0042,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, Math.max(12, points.length * 4), radius, 5, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  return mesh;
}

/**
 * Builds the primary sculpted widebody Sportback lower shell, contoured shark-nose/tail caps,
 * authentic body panel shut lines (hood, 4 doors, fuel door), crisp wheel-arch lip moldings,
 * carbon side skirts, double-sided dark wheel-well liners, and flat aerodynamic underbody.
 */
export function buildLowerBodyGroup(materials: CarMaterialLibrary): {
  bodyLowerGroup: THREE.Group;
  underbodyGroup: THREE.Group;
} {
  const bodyLowerGroup = new THREE.Group();
  bodyLowerGroup.name = 'Body_LowerShell';

  const stations = buildLongitudinalStations();
  const rightGrid = stations.map((z) => sampleLowerBodySection(z));
  const leftGrid = rightGrid.map((sec) =>
    sec.map((p) => ({ x: -p.x, y: p.y, z: p.z })),
  );

  const rightMesh = new THREE.Mesh(buildLoftGeometry(rightGrid, false), materials.bodyPaint);
  rightMesh.name = 'Body_Shell_Right';
  rightMesh.castShadow = true;
  rightMesh.receiveShadow = true;

  const leftMesh = new THREE.Mesh(buildLoftGeometry(leftGrid, true), materials.bodyPaint);
  leftMesh.name = 'Body_Shell_Left';
  leftMesh.castShadow = true;
  leftMesh.receiveShadow = true;

  bodyLowerGroup.add(rightMesh, leftMesh);

  // Sculpted Shark-Nose Front Cap matching exact vertical rake of the frontmost loft station
  const frontCapGrid: Array<Array<{ x: number; y: number; z: number }>> = [];
  const frontCols = 16;
  const frontSec = sampleLowerBodySection(CAR_DIMS.zFront);
  const frontProfileIndices = [1, 2, 3, 4, 5, 6, 10];
  for (let c = 0; c <= frontCols; c++) {
    const t = (c / frontCols) * 2 - 1; // -1..1
    const sideCurve = (1 - t * t) * 0.042;
    const row: Array<{ x: number; y: number; z: number }> = [];
    for (const idx of frontProfileIndices) {
      const sample = frontSec[idx];
      const maxX = idx === 10 ? frontSec[6].x : sample.x;
      row.push({
        x: t * maxX,
        y: sample.y,
        z: sample.z + sideCurve,
      });
    }
    frontCapGrid.push(row);
  }
  const frontCapMesh = new THREE.Mesh(buildLoftGeometry(frontCapGrid, true), materials.bodyPaint);
  frontCapMesh.name = 'Body_FrontBumperFace';
  frontCapMesh.castShadow = true;
  frontCapMesh.receiveShadow = true;
  bodyLowerGroup.add(frontCapMesh);

  // Sculpted Rear Tail Transom Cap matching exact undercut rake of the rearmost loft station
  const rearCapGrid: Array<Array<{ x: number; y: number; z: number }>> = [];
  const rearSec = sampleLowerBodySection(CAR_DIMS.zRear);
  for (let c = 0; c <= frontCols; c++) {
    const t = (c / frontCols) * 2 - 1;
    const tailCurve = (1 - t * t) * 0.048;
    const row: Array<{ x: number; y: number; z: number }> = [];
    for (const idx of frontProfileIndices) {
      const sample = rearSec[idx];
      const maxX = idx === 10 ? rearSec[6].x : sample.x;
      row.push({
        x: t * maxX,
        y: sample.y,
        z: sample.z - tailCurve,
      });
    }
    rearCapGrid.push(row);
  }
  const rearCapMesh = new THREE.Mesh(buildLoftGeometry(rearCapGrid, false), materials.bodyPaint);
  rearCapMesh.name = 'Body_RearBumperFace';
  rearCapMesh.castShadow = true;
  rearCapMesh.receiveShadow = true;
  bodyLowerGroup.add(rearCapMesh);

  // Authentic Automotive Body Panel Shut Lines (front doors, rear doors, hood seam)
  for (const side of [-1, 1] as const) {
    // 1. Front door leading seam (near A-pillar z = +0.86)
    const addDoorSeam = (zSeam: number, name: string) => {
      const sec = sampleLowerBodySection(zSeam);
      const pts = [1, 2, 3, 4, 5, 6].map(
        (idx) => new THREE.Vector3(side * (sec[idx].x + 0.002), sec[idx].y, sec[idx].z),
      );
      bodyLowerGroup.add(makeShutLine(pts, materials.panelGap, name, 0.0036));
    };

    addDoorSeam(0.84, `ShutLine_FrontDoorLead_${side > 0 ? 'R' : 'L'}`);
    addDoorSeam(-0.18, `ShutLine_CenterBPost_${side > 0 ? 'R' : 'L'}`);

    // Rear door trailing seam curving smoothly around rear wheel arch shoulder
    const rearSeamPts: THREE.Vector3[] = [];
    for (const [zStep, yIdx] of [
      [-1.02, 1],
      [-1.03, 2],
      [-1.04, 3],
      [-1.12, 4],
      [-1.24, 5],
      [-1.34, 6],
    ] as const) {
      const sec = sampleLowerBodySection(zStep);
      rearSeamPts.push(new THREE.Vector3(side * (sec[yIdx].x + 0.002), sec[yIdx].y, sec[yIdx].z));
    }
    bodyLowerGroup.add(
      makeShutLine(rearSeamPts, materials.panelGap, `ShutLine_RearDoorTrail_${side > 0 ? 'R' : 'L'}`, 0.0036),
    );

    // Hood clamshell side shut line running from A-pillar forward to headlight brow
    const hoodSeamPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const z = 1.06 + (2.36 - 1.06) * (i / 10);
      const sec = sampleLowerBodySection(z);
      hoodSeamPts.push(new THREE.Vector3(side * (sec[7].x + 0.004), sec[7].y + 0.003, sec[7].z));
    }
    bodyLowerGroup.add(
      makeShutLine(hoodSeamPts, materials.panelGap, `ShutLine_HoodEdge_${side > 0 ? 'R' : 'L'}`, 0.0038),
    );

    // Crisp recessed wheel-arch rim molding hugging front & rear semicircular openings cleanly
    for (const [axleName, zAxle, flareAmt] of [
      ['Front', CAR_DIMS.zFrontAxle, 0.026],
      ['Rear', CAR_DIMS.zRearAxle, 0.032],
    ] as const) {
      const archPts: THREE.Vector3[] = [];
      for (let i = 1; i <= 19; i++) {
        const theta = Math.PI - (Math.PI * i) / 20;
        const za = zAxle + Math.cos(theta) * (CAR_DIMS.archRadius - 0.002);
        const ya = CAR_DIMS.wheelRadius + Math.sin(theta) * (CAR_DIMS.archRadius - 0.002);
        const tArch = Math.max(0, 1 - Math.abs(za - zAxle) / CAR_DIMS.archRadius);
        const xa = bodyHalfWidthAt(za) + flareAmt * Math.sin(tArch * Math.PI * 0.5) - 0.004;
        if (ya >= CAR_DIMS.wheelRadius + 0.02) {
          archPts.push(new THREE.Vector3(side * xa, ya, za));
        }
      }
      if (archPts.length >= 4) {
        bodyLowerGroup.add(
          makeShutLine(archPts, materials.panelGap, `ArchLip_${axleName}_${side > 0 ? 'R' : 'L'}`, 0.0052),
        );
      }
    }
  }

  // Sculpted Carbon-Fiber Side Rocker Blades
  const skirtLength = (CAR_DIMS.zFrontAxle - CAR_DIMS.archRadius) - (CAR_DIMS.zRearAxle + CAR_DIMS.archRadius) - 0.02;
  const skirtGeo = new THREE.BoxGeometry(0.115, 0.048, skirtLength);
  for (const side of [-1, 1] as const) {
    const skirt = new THREE.Mesh(skirtGeo, materials.carbonFiber);
    skirt.name = side > 0 ? 'Aero_SideSkirt_Right' : 'Aero_SideSkirt_Left';
    skirt.position.set(side * 0.87, 0.142, 0.0);
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    bodyLowerGroup.add(skirt);

    const bladeGeo = new THREE.BoxGeometry(0.024, 0.022, skirtLength * 0.96);
    const blade = new THREE.Mesh(bladeGeo, materials.exteriorTrim);
    blade.name = side > 0 ? 'Trim_RockerBlade_Right' : 'Trim_RockerBlade_Left';
    blade.position.set(side * 0.92, 0.178, 0.0);
    bodyLowerGroup.add(blade);
  }

  // Flat Aerodynamic Underbody Floor & Deep Dark Double-Sided Wheel-Well Inner Liners
  const underbodyGroup = new THREE.Group();
  underbodyGroup.name = 'Chassis_Underbody';

  const panMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.06, 4.55),
    materials.matteBlackPlastic,
  );
  panMesh.name = 'Chassis_FloorPan';
  panMesh.position.set(0, 0.175, 0.01);
  panMesh.receiveShadow = true;
  underbodyGroup.add(panMesh);

  const frontBulkhead = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, 0.34, 1.36),
    materials.matteBlackPlastic,
  );
  frontBulkhead.name = 'Chassis_EngineBayCore';
  frontBulkhead.position.set(0, 0.35, 1.46);
  underbodyGroup.add(frontBulkhead);

  const rearBulkhead = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.56, 1.50),
    materials.matteBlackPlastic,
  );
  rearBulkhead.name = 'Chassis_TrunkCore';
  rearBulkhead.position.set(0, 0.47, -1.56);
  underbodyGroup.add(rearBulkhead);

  const linerMat = materials.matteBlackPlastic.clone();
  linerMat.name = 'Chassis_WheelWellLiner';
  linerMat.side = THREE.DoubleSide;
  materials.allMaterials.push(linerMat);

  const linerGeo = new THREE.CylinderGeometry(
    CAR_DIMS.archRadius - 0.005,
    CAR_DIMS.archRadius - 0.005,
    0.40,
    24,
    1,
    true,
    0,
    Math.PI,
  );
  linerGeo.rotateZ(Math.PI / 2);

  const wheelPositions: Array<{ name: string; x: number; z: number }> = [
    { name: 'Fender_InnerLiner_FL', x: 0.78, z: CAR_DIMS.zFrontAxle },
    { name: 'Fender_InnerLiner_FR', x: -0.78, z: CAR_DIMS.zFrontAxle },
    { name: 'Fender_InnerLiner_RL', x: 0.78, z: CAR_DIMS.zRearAxle },
    { name: 'Fender_InnerLiner_RR', x: -0.78, z: CAR_DIMS.zRearAxle },
  ];

  for (const wp of wheelPositions) {
    const liner = new THREE.Mesh(linerGeo, linerMat);
    liner.name = wp.name;
    // CylinderGeometry(0..PI) rotated +90 deg around Z already spans the upper wheel arch (y >= wheelRadius)
    liner.position.set(wp.x, CAR_DIMS.wheelRadius, wp.z);
    underbodyGroup.add(liner);

    const backDisc = new THREE.Mesh(
      new THREE.CircleGeometry(CAR_DIMS.archRadius - 0.008, 22),
      linerMat,
    );
    backDisc.name = `${wp.name}_Back`;
    backDisc.position.set(Math.sign(wp.x) * 0.58, CAR_DIMS.wheelRadius, wp.z);
    backDisc.rotation.y = wp.x > 0 ? Math.PI / 2 : -Math.PI / 2;
    underbodyGroup.add(backDisc);
  }

  return { bodyLowerGroup, underbodyGroup };
}

/**
 * Builds the sweeping fastback greenhouse roof arch, A/B/C pillars,
 * panoramic glass roof, dual windshield wipers, and transmissive smoked glass suite.
 */
export function buildGreenhouseGroups(materials: CarMaterialLibrary): {
  roofGroup: THREE.Group;
  glassGroup: THREE.Group;
} {
  const roofGroup = new THREE.Group();
  roofGroup.name = 'Body_GreenhouseRoof';

  const glassGroup = new THREE.Group();
  glassGroup.name = 'Glass_CabinSuite';

  const railZSteps = 34;
  const zStart = -2.26;
  const zEnd = 1.07;

  const buildCantRailSide = (side: 1 | -1) => {
    const grid: Array<Array<{ x: number; y: number; z: number }>> = [];
    for (let i = 0; i <= railZSteps; i++) {
      const t = i / railZSteps;
      const z = zStart + (zEnd - zStart) * t;
      const roofY = roofCenterYAt(z);
      const roofX = roofHalfWidthAt(z);
      const beltX = bodyHalfWidthAt(z) - 0.11;
      const beltY = beltYAt(z) + 0.012;

      const isA = z > 0.34;
      const isC = z < -1.18;
      const railW = isC ? 0.118 : isA ? 0.068 : 0.082;
      const crownDrop = 0.022;

      const outerX = isA
        ? THREE.MathUtils.lerp(roofX, beltX, Math.pow((z - 0.34) / (zEnd - 0.34), 0.9))
        : isC
          ? THREE.MathUtils.lerp(roofX, beltX, Math.pow((-1.18 - z) / (-1.18 - zStart), 1.15))
          : roofX;

      const outerY = isA
        ? THREE.MathUtils.lerp(roofY - crownDrop, beltY, (z - 0.34) / (zEnd - 0.34))
        : isC
          ? THREE.MathUtils.lerp(roofY - crownDrop, beltY, (-1.18 - z) / (-1.18 - zStart))
          : roofY - crownDrop;

      const innerX = Math.max(0.02, outerX - railW);
      const innerY = outerY + 0.018;

      grid.push([
        { x: side * (outerX + 0.01), y: outerY - 0.032, z },
        { x: side * outerX, y: outerY, z },
        { x: side * (innerX + railW * 0.35), y: innerY, z },
        { x: side * innerX, y: innerY - 0.004, z },
        { x: side * innerX, y: innerY - 0.036, z },
      ]);
    }
    const mesh = new THREE.Mesh(buildLoftGeometry(grid, side < 0), materials.bodyPaint);
    mesh.name = side > 0 ? 'Roof_CantRail_Right' : 'Roof_CantRail_Left';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  roofGroup.add(buildCantRailSide(1), buildCantRailSide(-1));

  // Gloss-black Panoramic Glass Roof Panel
  const panoGrid: Array<Array<{ x: number; y: number; z: number }>> = [];
  const panoU = 18;
  const panoV = 12;
  for (let u = 0; u <= panoU; u++) {
    const z = -0.96 + (0.36 - -0.96) * (u / panoU);
    const roofY = roofCenterYAt(z);
    const hw = roofHalfWidthAt(z) - 0.072;
    const row: Array<{ x: number; y: number; z: number }> = [];
    for (let v = 0; v <= panoV; v++) {
      const vt = (v / panoV) * 2 - 1;
      row.push({ x: vt * hw, y: roofY - vt * vt * 0.024, z });
    }
    panoGrid.push(row);
  }
  const panoMesh = new THREE.Mesh(buildLoftGeometry(panoGrid, true), materials.panoramicRoof);
  panoMesh.name = 'Roof_PanoramicPanel';
  panoMesh.castShadow = true;
  roofGroup.add(panoMesh);

  // Rear roof header bridge
  const headerGrid: Array<Array<{ x: number; y: number; z: number }>> = [];
  for (let u = 0; u <= 6; u++) {
    const z = -1.12 + (-0.94 - -1.12) * (u / 6);
    const roofY = roofCenterYAt(z);
    const hw = roofHalfWidthAt(z) - 0.068;
    const row: Array<{ x: number; y: number; z: number }> = [];
    for (let v = 0; v <= 10; v++) {
      const vt = (v / 10) * 2 - 1;
      row.push({ x: vt * hw, y: roofY - vt * vt * 0.022, z });
    }
    headerGrid.push(row);
  }
  const headerMesh = new THREE.Mesh(buildLoftGeometry(headerGrid, true), materials.bodyPaint);
  headerMesh.name = 'Roof_RearHeader';
  headerMesh.castShadow = true;
  roofGroup.add(headerMesh);

  // Compound-curved Front Windshield
  const wsGrid: Array<Array<{ x: number; y: number; z: number }>> = [];
  const wsU = 12;
  const wsV = 14;
  for (let u = 0; u <= wsU; u++) {
    const t = u / wsU;
    const zBase = 0.34 + (1.07 - 0.34) * t;
    const yBase = roofCenterYAt(zBase);
    const hw = THREE.MathUtils.lerp(roofHalfWidthAt(0.34) - 0.055, bodyHalfWidthAt(1.07) - 0.14, t);
    const row: Array<{ x: number; y: number; z: number }> = [];
    for (let v = 0; v <= wsV; v++) {
      const vt = (v / wsV) * 2 - 1;
      const x = vt * hw;
      const crownZ = (1 - vt * vt) * (0.04 + 0.045 * t);
      const crownY = -vt * vt * 0.025;
      row.push({ x, y: yBase + crownY, z: zBase + crownZ });
    }
    wsGrid.push(row);
  }
  const wsMesh = new THREE.Mesh(buildLoftGeometry(wsGrid, true), materials.cabinGlass);
  wsMesh.name = 'Glass_Windshield';
  wsMesh.renderOrder = 2;
  glassGroup.add(wsMesh);

  // Sleek dark cowl vent strip & dual articulated windshield wipers
  const cowlStrip = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.024, 0.075),
    materials.matteBlackPlastic,
  );
  cowlStrip.name = 'Windshield_CowlTray';
  cowlStrip.position.set(0, 0.935, 1.07);
  cowlStrip.rotation.x = 0.25;
  roofGroup.add(cowlStrip);

  for (const [idx, wx] of [0.22, -0.34].entries()) {
    const wiper = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.012, 0.014),
      materials.matteBlackPlastic,
    );
    wiper.name = `Windshield_Wiper_${idx + 1}`;
    wiper.position.set(wx, 0.955, 1.055);
    wiper.rotation.y = 0.08;
    wiper.rotation.z = -0.05;
    roofGroup.add(wiper);
  }

  // Sweeping Fastback Rear Hatch Glass
  const rgGrid: Array<Array<{ x: number; y: number; z: number }>> = [];
  const rgU = 14;
  const rgV = 14;
  for (let u = 0; u <= rgU; u++) {
    const t = u / rgU;
    const zBase = -2.14 + (-1.06 - -2.14) * t;
    const yBase = roofCenterYAt(zBase);
    const hw = THREE.MathUtils.lerp(0.61, roofHalfWidthAt(-1.06) - 0.08, t);
    const row: Array<{ x: number; y: number; z: number }> = [];
    for (let v = 0; v <= rgV; v++) {
      const vt = (v / rgV) * 2 - 1;
      const x = vt * hw;
      const crownZ = -(1 - vt * vt) * 0.055;
      const crownY = -vt * vt * 0.024;
      row.push({ x, y: yBase + crownY, z: zBase + crownZ });
    }
    rgGrid.push(row);
  }
  const rgMesh = new THREE.Mesh(buildLoftGeometry(rgGrid, true), materials.cabinGlass);
  rgMesh.name = 'Glass_RearFastbackHatch';
  rgMesh.renderOrder = 2;
  glassGroup.add(rgMesh);

  // Left & Right Frameless Sportback Side Windows
  const buildSideWindow = (side: 1 | -1) => {
    const swGrid: Array<Array<{ x: number; y: number; z: number }>> = [];
    const swU = 22;
    const zMin = -1.62;
    const zMax = 0.88;
    for (let u = 0; u <= swU; u++) {
      const t = u / swU;
      const z = zMin + (zMax - zMin) * t;
      const bY = beltYAt(z) + 0.008;
      const bX = bodyHalfWidthAt(z) - 0.125;

      let topY = roofCenterYAt(z) - 0.042;
      let topX = roofHalfWidthAt(z) - 0.015;
      if (z > 0.34) {
        const at = (z - 0.34) / (zMax - 0.34);
        topY = THREE.MathUtils.lerp(roofCenterYAt(0.34) - 0.042, bY + 0.04, Math.pow(at, 1.05));
        topX = THREE.MathUtils.lerp(roofHalfWidthAt(0.34) - 0.015, bX - 0.01, at);
      } else if (z < -1.12) {
        const ct = (-1.12 - z) / (-1.12 - zMin);
        topY = THREE.MathUtils.lerp(roofCenterYAt(-1.12) - 0.042, bY + 0.035, Math.pow(ct, 1.15));
        topX = THREE.MathUtils.lerp(roofHalfWidthAt(-1.12) - 0.015, bX - 0.015, ct);
      }

      const midX = (bX + topX) * 0.5 + 0.022;
      const midY = (bY + topY) * 0.5;

      swGrid.push([
        { x: side * bX, y: bY, z },
        { x: side * midX, y: midY, z },
        { x: side * topX, y: topY, z },
      ]);
    }
    const mesh = new THREE.Mesh(buildLoftGeometry(swGrid, side < 0), materials.cabinGlass);
    mesh.name = side > 0 ? 'Glass_SideWindows_Right' : 'Glass_SideWindows_Left';
    mesh.renderOrder = 2;
    return mesh;
  };

  glassGroup.add(buildSideWindow(1), buildSideWindow(-1));

  // Gloss-black flush B-Pillar vertical dividers & window surround trim
  for (const side of [-1, 1] as const) {
    const bPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.44, 0.068),
      materials.exteriorTrim,
    );
    bPillar.name = side > 0 ? 'Trim_BPillar_Right' : 'Trim_BPillar_Left';
    bPillar.position.set(side * 0.74, 1.152, -0.20);
    bPillar.rotation.z = side * 0.34;
    roofGroup.add(bPillar);

    const trimCurvePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const z = -1.68 + (0.94 - -1.68) * (i / 14);
      trimCurvePts.push(new THREE.Vector3(side * (bodyHalfWidthAt(z) - 0.112), beltYAt(z) + 0.014, z));
    }
    const trimCurve = new THREE.CatmullRomCurve3(trimCurvePts);
    const trimTube = new THREE.Mesh(
      new THREE.TubeGeometry(trimCurve, 24, 0.011, 6, false),
      materials.exteriorTrim,
    );
    trimTube.name = side > 0 ? 'Trim_WindowBeltline_Right' : 'Trim_WindowBeltline_Left';
    roofGroup.add(trimTube);
  }

  // Shark-fin roof antenna
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.15, 0);
  finShape.lineTo(0.04, 0.052);
  finShape.lineTo(0, 0.042);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  finGeo.center();
  finGeo.rotateY(Math.PI / 2);
  const sharkFin = new THREE.Mesh(finGeo, materials.panoramicRoof);
  sharkFin.name = 'Roof_SharkFinAntenna';
  sharkFin.position.set(0, roofCenterYAt(-1.02) + 0.022, -1.02);
  roofGroup.add(sharkFin);

  return { roofGroup, glassGroup };
}
