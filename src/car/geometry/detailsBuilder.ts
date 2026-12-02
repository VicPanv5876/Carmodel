import * as THREE from 'three';
import type { CarMaterialLibrary } from '../materials';
import { CAR_DIMS, bodyHalfWidthAt, beltYAt } from './sportbackProfile';

/**
 * Helper: curves a mesh geometry's Z coordinates smoothly as |X| increases
 * so grilles, headlights, taillights, and diffusers wrap organically around the car nose/tail.
 */
function bendGeometryAlongX(geo: THREE.BufferGeometry, curveFactor: number): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setZ(i, z + curveFactor * x * x);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the wide hexagonal honeycomb front grille (strictly DEBADGED — zero logos),
 * unified lower dark aero valance, dual sculpted side air intakes, and carbon chin splitter.
 */
export function buildFrontFasciaGroup(materials: CarMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Front_Fascia_Grille';

  // Wide low octagonal/hexagonal Singleframe outer contour, cleanly wrapping the shark-nose
  const outer = new THREE.Shape();
  outer.moveTo(-0.39, 0.15);
  outer.lineTo(0.39, 0.15);
  outer.lineTo(0.51, 0.025);
  outer.lineTo(0.42, -0.14);
  outer.lineTo(-0.42, -0.14);
  outer.lineTo(-0.51, 0.025);
  outer.closePath();

  const innerHole = new THREE.Path();
  innerHole.moveTo(-0.362, 0.122);
  innerHole.lineTo(0.362, 0.122);
  innerHole.lineTo(0.474, 0.022);
  innerHole.lineTo(0.392, -0.112);
  innerHole.lineTo(-0.392, -0.112);
  innerHole.lineTo(-0.474, 0.022);
  innerHole.closePath();
  outer.holes.push(innerHole);

  const bezelGeo = bendGeometryAlongX(
    new THREE.ExtrudeGeometry(outer, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 3,
    }).center(),
    -0.14,
  );
  const bezelMesh = new THREE.Mesh(bezelGeo, materials.exteriorTrim);
  bezelMesh.name = 'Grille_SingleframeBezel';
  bezelMesh.position.set(0, 0.365, CAR_DIMS.zFront + 0.070);
  bezelMesh.rotation.x = 0.075;
  group.add(bezelMesh);

  // Clean Debadged 3D Hexagonal Honeycomb Grille Panel sitting flush inside the Singleframe bezel
  const meshShape = new THREE.Shape();
  meshShape.moveTo(-0.372, 0.13);
  meshShape.lineTo(0.372, 0.13);
  meshShape.lineTo(0.484, 0.024);
  meshShape.lineTo(0.402, -0.12);
  meshShape.lineTo(-0.402, -0.12);
  meshShape.lineTo(-0.484, 0.024);
  meshShape.closePath();

  const honeycombGeo = bendGeometryAlongX(
    new THREE.ExtrudeGeometry(meshShape, {
      depth: 0.018,
      bevelEnabled: false,
    }).center(),
    -0.14,
  );
  const honeycombMesh = new THREE.Mesh(honeycombGeo, materials.grilleHoneycomb);
  honeycombMesh.name = 'Grille_DebadgedHoneycomb';
  honeycombMesh.position.set(0, 0.365, CAR_DIMS.zFront + 0.064);
  honeycombMesh.rotation.x = 0.075;
  group.add(honeycombMesh);

  // Sculpted RS Triangular Side Air Intakes curved along exact lower bumper corner contour
  const intakeCurve = -0.62;
  const intakeShroudGeo = bendGeometryAlongX(new THREE.BoxGeometry(0.24, 0.145, 0.020, 10, 1, 1), intakeCurve);
  const intakeMeshGeo = bendGeometryAlongX(new THREE.BoxGeometry(0.215, 0.122, 0.014, 10, 1, 1), intakeCurve);
  const intakeBladeGeo = bendGeometryAlongX(new THREE.BoxGeometry(0.21, 0.014, 0.018, 10, 1, 1), intakeCurve);

  for (const side of [-1, 1] as const) {
    const intakeGroup = new THREE.Group();
    intakeGroup.name = side > 0 ? 'Front_SideIntake_Right' : 'Front_SideIntake_Left';

    const shroud = new THREE.Mesh(intakeShroudGeo, materials.exteriorTrim);
    intakeGroup.add(shroud);

    const backing = new THREE.Mesh(intakeMeshGeo, materials.grilleHoneycomb);
    backing.position.z = 0.005;
    intakeGroup.add(backing);

    const blade = new THREE.Mesh(intakeBladeGeo, materials.carbonFiber);
    blade.position.set(0, 0.004, 0.010);
    blade.rotation.z = side * 0.12;
    intakeGroup.add(blade);

    intakeGroup.position.set(side * 0.615, 0.325, CAR_DIMS.zFront + 0.010);
    intakeGroup.rotation.y = side * 0.48;
    intakeGroup.rotation.x = 0.06;
    group.add(intakeGroup);
  }

  // Wrapped Carbon-Fiber Front Chin Splitter with aerodynamic endplates
  const splitterShape = new THREE.Shape();
  splitterShape.moveTo(-0.75, -0.14);
  splitterShape.quadraticCurveTo(-0.67, 0.09, -0.38, 0.155);
  splitterShape.quadraticCurveTo(0, 0.20, 0.38, 0.155);
  splitterShape.quadraticCurveTo(0.67, 0.09, 0.75, -0.14);
  splitterShape.lineTo(0.64, -0.18);
  splitterShape.lineTo(-0.64, -0.18);
  splitterShape.closePath();

  const splitterGeo = new THREE.ExtrudeGeometry(splitterShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  splitterGeo.rotateX(Math.PI / 2);
  const splitterMesh = new THREE.Mesh(splitterGeo, materials.carbonFiber);
  splitterMesh.name = 'Aero_FrontCarbonSplitter';
  splitterMesh.position.set(0, 0.185, CAR_DIMS.zFront - 0.068);
  splitterMesh.castShadow = true;
  group.add(splitterMesh);

  return group;
}

/**
 * Builds sleek, flush-contoured Matrix Laser LED headlights hugging the front nose corner
 * with subtle (~10mm) surface relief, segmented white DRL blades, dual projector optics,
 * blue laser core accent, and curved clear outer lens.
 */
export function buildMatrixHeadlightsGroup(materials: CarMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Lighting_MatrixHeadlights';

  // Parabolic wrap matching the exact front corner fender contour from x=0.43..0.76
  const lampBend = -0.68;

  for (const side of [-1, 1] as const) {
    const lamp = new THREE.Group();
    lamp.name = side > 0 ? 'Headlight_Matrix_Right' : 'Headlight_Matrix_Left';

    // Slim recessed headlight housing sitting flush with only subtle surface relief
    const housingGeo = bendGeometryAlongX(new THREE.BoxGeometry(0.35, 0.056, 0.022, 14, 1, 1), lampBend);
    const housing = new THREE.Mesh(housingGeo, materials.matteBlackPlastic);
    lamp.add(housing);

    // Subtle gloss trim eyebrow along top edge
    const browGeo = bendGeometryAlongX(new THREE.BoxGeometry(0.355, 0.007, 0.024, 14, 1, 1), lampBend);
    const brow = new THREE.Mesh(browGeo, materials.exteriorTrim);
    brow.position.set(0, 0.028, 0.001);
    lamp.add(brow);

    // Dual laser projector optics recessed inside the curved housing
    for (const px of [-0.055, 0.05]) {
      const lx = side * px;
      const proj = new THREE.Mesh(
        new THREE.BoxGeometry(0.050, 0.018, 0.012),
        materials.ledHeadlightProjector,
      );
      proj.position.set(lx, 0.002, 0.008 + lampBend * lx * lx);
      lamp.add(proj);
    }

    // Authentic RS Matrix Laser blue optical accent bar
    const laserX = side * -0.004;
    const laserDot = new THREE.Mesh(
      new THREE.BoxGeometry(0.030, 0.007, 0.012),
      materials.ledLaserAccent,
    );
    laserDot.position.set(laserX, 0.006, 0.009 + lampBend * laserX * laserX);
    lamp.add(laserDot);

    // Continuous lower sharp LED DRL blade following the exact fender wrap
    const drlLowerGeo = bendGeometryAlongX(new THREE.BoxGeometry(0.33, 0.009, 0.010, 14, 1, 1), lampBend);
    const drlLower = new THREE.Mesh(drlLowerGeo, materials.ledHeadlightDrl);
    drlLower.position.set(0, -0.020, 0.011);
    lamp.add(drlLower);

    // Dedicated amber front turn-signal LED strip (+X = Vehicle Left, -X = Vehicle Right)
    const turnBarGeo = bendGeometryAlongX(new THREE.BoxGeometry(0.34, 0.012, 0.011, 14, 1, 1), lampBend);
    const turnBarMat = side > 0 ? materials.ledTurnSignalLeft : materials.ledTurnSignalRight;
    const turnBar = new THREE.Mesh(turnBarGeo, turnBarMat);
    turnBar.name = side > 0 ? 'Headlight_TurnSignal_L' : 'Headlight_TurnSignal_R';
    turnBar.position.set(0, -0.009, 0.012);
    lamp.add(turnBar);

    // 5 Signature RS vertical segmented LED ticks along upper brow
    for (let k = 0; k < 5; k++) {
      const lx = side * (-0.115 + k * 0.045);
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(0.009, 0.016, 0.010),
        materials.ledHeadlightDrl,
      );
      tick.position.set(lx, 0.015, 0.010 + lampBend * lx * lx);
      tick.rotation.z = side * -0.14;
      lamp.add(tick);
    }

    // Clear curved outer polycarbonate lens cover sitting nearly flush (~10mm proud)
    const lensGeo = bendGeometryAlongX(new THREE.BoxGeometry(0.355, 0.060, 0.008, 14, 1, 1), lampBend);
    const lens = new THREE.Mesh(lensGeo, materials.headlightLens);
    lens.position.set(0, 0, 0.015);
    lens.renderOrder = 3;
    lamp.add(lens);

    lamp.position.set(side * 0.60, 0.525, CAR_DIMS.zFront + 0.030);
    lamp.rotation.y = side * 0.48;
    lamp.rotation.z = side * 0.04;
    lamp.rotation.x = 0.08;
    group.add(lamp);
  }

  return group;
}

/**
 * Builds the curved full-width rear OLED lightbar hugging the exact tail width,
 * sculpted license-plate recess bay, tapered carbon rear diffuser with strakes, and dual oval exhausts.
 */
export function buildRearAssemblies(materials: CarMaterialLibrary): {
  rearLightGroup: THREE.Group;
  rearDiffuserGroup: THREE.Group;
} {
  const rearLightGroup = new THREE.Group();
  rearLightGroup.name = 'Lighting_RearOLEDLightbar';

  const barWidth = 1.44;
  const tailBend = 0.11;

  const housingGeo = bendGeometryAlongX(
    new THREE.BoxGeometry(barWidth, 0.088, 0.046, 24, 1, 1),
    tailBend,
  );
  const housing = new THREE.Mesh(housingGeo, materials.matteBlackPlastic);
  housing.name = 'Taillight_Housing';
  housing.position.set(0, 0.735, CAR_DIMS.zRear - 0.068);
  rearLightGroup.add(housing);

  // Continuous glowing crimson horizontal OLED light blade
  const centerStripGeo = bendGeometryAlongX(
    new THREE.BoxGeometry(barWidth - 0.03, 0.014, 0.018, 24, 1, 1),
    tailBend,
  );
  const centerStrip = new THREE.Mesh(centerStripGeo, materials.oledTaillight);
  centerStrip.name = 'Taillight_ContinuousOLED';
  centerStrip.position.set(0, 0.728, CAR_DIMS.zRear - 0.085);
  rearLightGroup.add(centerStrip);

  // Upper thin OLED accent line
  const upperLineGeo = bendGeometryAlongX(
    new THREE.BoxGeometry(barWidth - 0.08, 0.007, 0.016, 24, 1, 1),
    tailBend,
  );
  const upperLine = new THREE.Mesh(upperLineGeo, materials.oledTaillight);
  upperLine.name = 'Taillight_UpperOLEDAccent';
  upperLine.position.set(0, 0.764, CAR_DIMS.zRear - 0.083);
  rearLightGroup.add(upperLine);

  // 10 Signature vertical segmented OLED prisms on each outer flank
  const bladeGeo = new THREE.BoxGeometry(0.012, 0.050, 0.018);
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 10; i++) {
      const x = side * (0.28 + i * 0.042);
      const blade = new THREE.Mesh(bladeGeo, materials.oledTaillight);
      blade.position.set(x, 0.741, CAR_DIMS.zRear - 0.083 + tailBend * x * x);
      blade.rotation.y = side * -0.22;
      rearLightGroup.add(blade);
    }

    // Flush wrap-around rear quarter taillight lens hugging fender corner
    const cornerWing = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.078, 0.17),
      materials.oledTaillight,
    );
    cornerWing.name = side > 0 ? 'Taillight_CornerWing_Left' : 'Taillight_CornerWing_Right';
    cornerWing.position.set(side * 0.76, 0.738, CAR_DIMS.zRear + 0.068);
    cornerWing.rotation.y = side * -0.44;
    rearLightGroup.add(cornerWing);

    // Dynamic amber rear turn-signal bar (+X = Vehicle Left, -X = Vehicle Right)
    const rearTurnMat = side > 0 ? materials.ledTurnSignalLeft : materials.ledTurnSignalRight;
    const rearTurnGeo = new THREE.BoxGeometry(0.44, 0.014, 0.018, 12, 1, 1);
    const rtPos = rearTurnGeo.attributes.position;
    for (let vi = 0; vi < rtPos.count; vi++) {
      const worldX = side * 0.46 + rtPos.getX(vi);
      rtPos.setZ(vi, rtPos.getZ(vi) + tailBend * worldX * worldX);
    }
    rtPos.needsUpdate = true;
    rearTurnGeo.computeVertexNormals();
    const rearTurnBar = new THREE.Mesh(rearTurnGeo, rearTurnMat);
    rearTurnBar.name = side > 0 ? 'Taillight_TurnSignal_L' : 'Taillight_TurnSignal_R';
    rearTurnBar.position.set(side * 0.46, 0.704, CAR_DIMS.zRear - 0.086);
    rearLightGroup.add(rearTurnBar);

    const rearCornerTurn = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.016, 0.145),
      rearTurnMat,
    );
    rearCornerTurn.name = side > 0 ? 'Taillight_CornerTurn_L' : 'Taillight_CornerTurn_R';
    rearCornerTurn.position.set(side * 0.762, 0.706, CAR_DIMS.zRear + 0.068);
    rearCornerTurn.rotation.y = side * -0.44;
    rearLightGroup.add(rearCornerTurn);
  }

  // Curved smoked translucent outer polycarbonate lens
  const smokedLensGeo = bendGeometryAlongX(
    new THREE.BoxGeometry(barWidth + 0.01, 0.092, 0.012, 24, 1, 1),
    tailBend,
  );
  const smokedLens = new THREE.Mesh(smokedLensGeo, materials.taillightLens);
  smokedLens.name = 'Taillight_SmokedLens';
  smokedLens.position.set(0, 0.735, CAR_DIMS.zRear - 0.094);
  smokedLens.renderOrder = 3;
  rearLightGroup.add(smokedLens);

  // Sculpted Debadged Rear License-Plate Recess Bay (adds strong authentic rear scale & shadow!)
  const plateFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.135, 0.018),
    materials.exteriorTrim,
  );
  plateFrame.name = 'Rear_LicenseBayFrame';
  plateFrame.position.set(0, 0.56, CAR_DIMS.zRear - 0.056);
  plateFrame.rotation.x = 0.08;
  rearLightGroup.add(plateFrame);

  const plateBlank = new THREE.Mesh(
    new THREE.BoxGeometry(0.51, 0.105, 0.012),
    materials.matteBlackPlastic,
  );
  plateBlank.name = 'Rear_StudioPlateBlank';
  plateBlank.position.set(0, 0.56, CAR_DIMS.zRear - 0.064);
  plateBlank.rotation.x = 0.08;
  rearLightGroup.add(plateBlank);

  // Slim red horizontal rear bumper reflectors flanking the lower bumper
  for (const side of [-1, 1] as const) {
    const reflector = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.016, 0.014),
      materials.oledTaillight,
    );
    reflector.name = side > 0 ? 'Rear_Reflector_Right' : 'Rear_Reflector_Left';
    reflector.position.set(side * 0.54, 0.445, CAR_DIMS.zRear - 0.025);
    reflector.rotation.y = side * -0.26;
    rearLightGroup.add(reflector);
  }

  // Tapered Rear Carbon Diffuser & Dual Massive Signature RS Oval Exhaust Tailpipes
  const rearDiffuserGroup = new THREE.Group();
  rearDiffuserGroup.name = 'Rear_Diffuser_Exhaust';

  const diffuserGeo = bendGeometryAlongX(
    new THREE.BoxGeometry(1.26, 0.185, 0.16, 18, 1, 1),
    0.115,
  );
  const diffuserMain = new THREE.Mesh(diffuserGeo, materials.carbonFiber);
  diffuserMain.name = 'Rear_CarbonDiffuserBody';
  diffuserMain.position.set(0, 0.285, CAR_DIMS.zRear + 0.015);
  diffuserMain.rotation.x = -0.14;
  diffuserMain.castShadow = true;
  rearDiffuserGroup.add(diffuserMain);

  const diffBarGeo = bendGeometryAlongX(
    new THREE.BoxGeometry(1.24, 0.022, 0.042, 18, 1, 1),
    0.115,
  );
  const diffBar = new THREE.Mesh(diffBarGeo, materials.exteriorTrim);
  diffBar.position.set(0, 0.375, CAR_DIMS.zRear - 0.056);
  rearDiffuserGroup.add(diffBar);

  // 5 Aerodynamic vertical diffuser strakes/fins
  const finGeo = new THREE.BoxGeometry(0.018, 0.142, 0.14);
  for (const fx of [-0.25, -0.125, 0.0, 0.125, 0.25]) {
    const fin = new THREE.Mesh(finGeo, materials.exteriorTrim);
    fin.position.set(fx, 0.255, CAR_DIMS.zRear - 0.032 + 0.105 * fx * fx);
    fin.rotation.x = -0.16;
    rearDiffuserGroup.add(fin);
  }

  // Dual Massive RS Oval Exhaust Tips nestled cleanly inside diffuser cutouts
  const outerPipeGeo = new THREE.CylinderGeometry(0.064, 0.068, 0.17, 28, 1, true);
  outerPipeGeo.rotateX(Math.PI / 2);
  outerPipeGeo.scale(1.42, 0.86, 1.0);

  const innerBoreGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.15, 24);
  innerBoreGeo.rotateX(Math.PI / 2);
  innerBoreGeo.scale(1.40, 0.84, 1.0);

  const lipRingGeo = new THREE.TorusGeometry(0.063, 0.0085, 12, 28);
  lipRingGeo.scale(1.42, 0.86, 1.0);

  for (const side of [-1, 1] as const) {
    const exhaust = new THREE.Group();
    exhaust.name = side > 0 ? 'Exhaust_OvalRS_Right' : 'Exhaust_OvalRS_Left';

    const pipe = new THREE.Mesh(outerPipeGeo, materials.exhaustChrome);
    const bore = new THREE.Mesh(innerBoreGeo, materials.matteBlackPlastic);
    bore.position.z = 0.015;
    const lip = new THREE.Mesh(lipRingGeo, materials.exhaustChrome);
    lip.position.z = -0.085;

    exhaust.add(pipe, bore, lip);
    const ex = side * 0.44;
    exhaust.position.set(ex, 0.282, CAR_DIMS.zRear - 0.036 + 0.105 * ex * ex);
    exhaust.rotation.y = side * -0.12;
    rearDiffuserGroup.add(exhaust);
  }

  return { rearLightGroup, rearDiffuserGroup };
}

/**
 * Builds the horizontally-oriented flush-mounted retractable active rear wing.
 */
export function buildActiveSpoilerGroup(materials: CarMaterialLibrary): {
  spoilerContainer: THREE.Group;
  spoilerBladePivot: THREE.Group;
} {
  const spoilerContainer = new THREE.Group();
  spoilerContainer.name = 'Aero_ActiveRearSpoiler';

  const spoilerBladePivot = new THREE.Group();
  spoilerBladePivot.name = 'Spoiler_RetractableAssembly';
  spoilerBladePivot.position.set(0, 0.942, -2.30);

  const wingGeo = bendGeometryAlongX(
    new THREE.BoxGeometry(1.16, 0.022, 0.165, 20, 1, 4),
    0.09,
  );
  const pos = wingGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const crownY = -0.028 * x * x;
    const taper = z < -0.04 ? 0.55 : z > 0.04 ? 0.72 : 1.0;
    pos.setY(i, y * taper + crownY);
  }
  pos.needsUpdate = true;
  wingGeo.computeVertexNormals();

  const wingMesh = new THREE.Mesh(wingGeo, materials.carbonFiber);
  wingMesh.name = 'Spoiler_CarbonAirfoil';
  wingMesh.castShadow = true;
  spoilerBladePivot.add(wingMesh);

  const strutGeo = new THREE.BoxGeometry(0.028, 0.10, 0.042);
  for (const side of [-1, 1] as const) {
    const strut = new THREE.Mesh(strutGeo, materials.exteriorTrim);
    strut.name = side > 0 ? 'Spoiler_Actuator_Right' : 'Spoiler_Actuator_Left';
    strut.position.set(side * 0.30, -0.055, 0.01);
    spoilerBladePivot.add(strut);
  }

  spoilerContainer.add(spoilerBladePivot);
  return { spoilerContainer, spoilerBladePivot };
}

/**
 * Builds sculpted aerodynamic side mirrors with LED indicators and flush 4-door handles.
 */
export function buildMirrorsAndHandlesGroup(materials: CarMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Mirrors_Trim_Handles';

  for (const side of [-1, 1] as const) {
    const mirror = new THREE.Group();
    mirror.name = side > 0 ? 'SideMirror_Right' : 'SideMirror_Left';

    const stalk = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.032, 0.064),
      materials.exteriorTrim,
    );
    stalk.position.set(side * 0.03, -0.02, 0);
    stalk.rotation.z = side * 0.25;
    mirror.add(stalk);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.086, 18, 14),
      materials.carbonFiber,
    );
    cap.scale.set(1.25, 0.60, 0.80);
    cap.position.set(side * 0.115, 0.014, -0.01);
    cap.castShadow = true;
    mirror.add(cap);

    const mirrorTurnMat = side > 0 ? materials.ledTurnSignalLeft : materials.ledTurnSignalRight;
    const signal = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.014, 0.022),
      mirrorTurnMat,
    );
    signal.name = side > 0 ? 'SideMirror_TurnSignal_L' : 'SideMirror_TurnSignal_R';
    signal.position.set(side * 0.125, 0.008, 0.056);
    signal.rotation.y = side * -0.18;
    mirror.add(signal);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.155, 0.072),
      materials.exhaustChrome,
    );
    glass.position.set(side * 0.115, 0.012, -0.070);
    glass.rotation.y = Math.PI;
    mirror.add(glass);

    const zMirror = 0.62;
    mirror.position.set(side * (bodyHalfWidthAt(zMirror) - 0.065), beltYAt(zMirror) + 0.042, zMirror);
    group.add(mirror);

    for (const [idx, zh] of [0.16, -0.68].entries()) {
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.022, 0.14),
        materials.exteriorTrim,
      );
      handle.name = `DoorHandle_${side > 0 ? 'R' : 'L'}${idx + 1}`;
      handle.position.set(side * (bodyHalfWidthAt(zh) + 0.004), beltYAt(zh) - 0.076, zh);
      group.add(handle);
    }
  }

  return group;
}

/**
 * Builds the detailed dark RS sport cabin interior visible through the transmissive glass:
 * dashboard, MMI displays, red ambient light strip, rear-view mirror, steering wheel, and 4 bucket seats.
 */
export function buildCabinInteriorGroup(materials: CarMaterialLibrary): {
  interiorGroup: THREE.Group;
  steeringWheel: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'Cabin_Interior';

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.06, 2.25),
    materials.interiorAlcantara,
  );
  floor.name = 'Interior_FloorTub';
  floor.position.set(0, 0.25, -0.15);
  group.add(floor);

  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.26, 0.48),
    materials.interiorLeather,
  );
  dash.name = 'Interior_Dashboard';
  dash.position.set(0, 0.78, 0.66);
  dash.rotation.x = 0.14;
  group.add(dash);

  // Subtle glowing RS red ambient light strip along the cockpit dashboard
  const ambientDashStrip = new THREE.Mesh(
    new THREE.BoxGeometry(1.28, 0.010, 0.015),
    materials.interiorAmbient,
  );
  ambientDashStrip.name = 'Interior_AmbientDashStrip';
  ambientDashStrip.position.set(0, 0.84, 0.415);
  group.add(ambientDashStrip);

  // Interior rear-view mirror mounted near windshield top header
  const rearViewMirror = new THREE.Mesh(
    new THREE.BoxGeometry(0.19, 0.052, 0.032),
    materials.matteBlackPlastic,
  );
  rearViewMirror.name = 'Interior_RearViewMirror';
  rearViewMirror.position.set(0, 1.26, 0.44);
  group.add(rearViewMirror);

  const mainScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.14, 0.02),
    materials.interiorScreen,
  );
  mainScreen.name = 'Interior_MMIDisplay';
  mainScreen.position.set(0, 0.80, 0.42);
  mainScreen.rotation.x = -0.22;
  group.add(mainScreen);

  const gaugeScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.11, 0.02),
    materials.interiorScreen,
  );
  gaugeScreen.name = 'Interior_VirtualCockpit';
  gaugeScreen.position.set(0.36, 0.85, 0.48);
  gaugeScreen.rotation.x = -0.12;
  group.add(gaugeScreen);

  const steerGroup = new THREE.Group();
  steerGroup.name = 'Interior_SteeringWheel';
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.155, 0.019, 10, 28),
    materials.interiorAlcantara,
  );
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.04, 16),
    materials.interiorLeather,
  );
  hub.rotation.x = Math.PI / 2;
  steerGroup.add(rim, hub);
  steerGroup.position.set(0.36, 0.84, 0.34);
  steerGroup.rotation.x = -0.34;
  group.add(steerGroup);

  const consoleMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.28, 1.52),
    materials.interiorLeather,
  );
  consoleMesh.name = 'Interior_CenterConsole';
  consoleMesh.position.set(0, 0.48, -0.05);
  group.add(consoleMesh);

  const makeBucketSeat = (name: string, x: number, z: number, scale = 1.0) => {
    const seat = new THREE.Group();
    seat.name = name;

    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(0.46 * scale, 0.11 * scale, 0.48 * scale),
      materials.interiorLeather,
    );
    cushion.position.set(0, 0.06, 0);
    seat.add(cushion);

    const backrest = new THREE.Mesh(
      new THREE.BoxGeometry(0.44 * scale, 0.62 * scale, 0.11 * scale),
      materials.interiorLeather,
    );
    backrest.position.set(0, 0.36 * scale, -0.21 * scale);
    backrest.rotation.x = -0.24;
    seat.add(backrest);

    for (const bs of [-1, 1] as const) {
      const bolster = new THREE.Mesh(
        new THREE.BoxGeometry(0.075 * scale, 0.44 * scale, 0.14 * scale),
        materials.interiorAlcantara,
      );
      bolster.position.set(bs * 0.215 * scale, 0.30 * scale, -0.15 * scale);
      bolster.rotation.x = -0.22;
      seat.add(bolster);
    }

    const headrest = new THREE.Mesh(
      new THREE.BoxGeometry(0.22 * scale, 0.20 * scale, 0.095 * scale),
      materials.interiorAlcantara,
    );
    headrest.position.set(0, 0.72 * scale, -0.30 * scale);
    headrest.rotation.x = -0.14;
    seat.add(headrest);

    seat.position.set(x, 0.32, z);
    return seat;
  };

  group.add(
    makeBucketSeat('Seat_FrontLeft', 0.36, -0.02, 1.0),
    makeBucketSeat('Seat_FrontRight', -0.36, -0.02, 1.0),
    makeBucketSeat('Seat_RearLeft', 0.34, -0.84, 0.92),
    makeBucketSeat('Seat_RearRight', -0.34, -0.84, 0.92),
  );

  const shelf = new THREE.Mesh(
    new THREE.BoxGeometry(1.26, 0.06, 0.56),
    materials.interiorAlcantara,
  );
  shelf.name = 'Interior_RearShelf';
  shelf.position.set(0, 0.86, -1.52);
  group.add(shelf);

  return { interiorGroup: group, steeringWheel: steerGroup };
}
