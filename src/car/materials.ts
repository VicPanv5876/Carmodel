import * as THREE from 'three';
import type { PaintVariantSpec, PbrOverrides } from './types';
import type { ProceduralTextureBundle } from './textures';

export interface CarMaterialLibrary {
  bodyPaint: THREE.MeshPhysicalMaterial;
  panoramicRoof: THREE.MeshPhysicalMaterial;
  cabinGlass: THREE.MeshPhysicalMaterial;
  headlightLens: THREE.MeshPhysicalMaterial;
  taillightLens: THREE.MeshPhysicalMaterial;
  exteriorTrim: THREE.MeshPhysicalMaterial;
  panelGap: THREE.MeshStandardMaterial;
  carbonFiber: THREE.MeshPhysicalMaterial;
  grilleHoneycomb: THREE.MeshStandardMaterial;
  matteBlackPlastic: THREE.MeshStandardMaterial;
  ledHeadlightDrl: THREE.MeshStandardMaterial;
  ledHeadlightProjector: THREE.MeshStandardMaterial;
  ledLaserAccent: THREE.MeshStandardMaterial;
  oledTaillight: THREE.MeshStandardMaterial;
  ledTurnSignalLeft: THREE.MeshStandardMaterial;
  ledTurnSignalRight: THREE.MeshStandardMaterial;
  wheelAlloy: THREE.MeshPhysicalMaterial;
  wheelSpokePocket: THREE.MeshPhysicalMaterial;
  wheelInnerBarrel: THREE.MeshStandardMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  brakeRotor: THREE.MeshStandardMaterial;
  brakeCaliper: THREE.MeshPhysicalMaterial;
  exhaustChrome: THREE.MeshPhysicalMaterial;
  interiorLeather: THREE.MeshStandardMaterial;
  interiorAlcantara: THREE.MeshStandardMaterial;
  interiorScreen: THREE.MeshStandardMaterial;
  interiorAmbient: THREE.MeshStandardMaterial;
  allMaterials: THREE.Material[];
  applyVariant: (variant: PaintVariantSpec, overrides: PbrOverrides, lightsOn: boolean, isSoftwareGl: boolean) => void;
  setTurnSignalLevels: (leftLevel: number, rightLevel: number, emissiveStrength: number) => void;
  setWireframe: (enabled: boolean) => void;
  dispose: () => void;
}

/**
 * Instantiates the complete Khronos glTF 2.0 PBR material suite matching
 * CarConcept.glb extensions: KHR_materials_clearcoat, KHR_materials_iridescence,
 * KHR_materials_transmission, KHR_materials_ior, and KHR_materials_emissive_strength.
 */
export function createCarMaterialLibrary(
  textures: ProceduralTextureBundle,
  initialVariant: PaintVariantSpec,
  isSoftwareGl: boolean,
): CarMaterialLibrary {
  const bodyPaint = new THREE.MeshPhysicalMaterial({
    name: 'CarPaint_Body',
    color: new THREE.Color(initialVariant.paintColor),
    metalness: initialVariant.metalness,
    roughness: initialVariant.roughness,
    normalMap: textures.paintFlakeNormal,
    normalScale: new THREE.Vector2(0.035, 0.035),
    clearcoat: initialVariant.clearcoat,
    clearcoatRoughness: initialVariant.clearcoatRoughness,
    iridescence: initialVariant.iridescence,
    iridescenceIOR: initialVariant.iridescenceIOR,
    envMapIntensity: 1.45,
  });
  Object.assign(bodyPaint, {
    iridescenceThicknessMinimum: initialVariant.iridescenceThicknessRange[0],
    iridescenceThicknessMaximum: initialVariant.iridescenceThicknessRange[1],
  });

  const panoramicRoof = new THREE.MeshPhysicalMaterial({
    name: 'Roof_PanoramicGlass',
    color: new THREE.Color('#07090d'),
    metalness: 0.12,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.65,
  });

  const cabinGlass = new THREE.MeshPhysicalMaterial({
    name: 'Glass_CabinSmoked',
    color: new THREE.Color('#0f141c'),
    metalness: 0.06,
    roughness: 0.035,
    ior: 1.52,
    transmission: isSoftwareGl ? 0 : 0.72,
    thickness: 0.04,
    attenuationColor: new THREE.Color('#16202e'),
    attenuationDistance: 0.85,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: isSoftwareGl ? 0.56 : 1.0,
    depthWrite: false,
    envMapIntensity: 1.8,
  });

  const headlightLens = new THREE.MeshPhysicalMaterial({
    name: 'Glass_HeadlightLens',
    color: new THREE.Color('#eef5ff'),
    metalness: 0.0,
    roughness: 0.03,
    ior: 1.54,
    transmission: isSoftwareGl ? 0 : 0.92,
    thickness: 0.025,
    clearcoat: 1.0,
    clearcoatRoughness: 0.015,
    transparent: true,
    opacity: isSoftwareGl ? 0.24 : 1.0,
    depthWrite: false,
    envMapIntensity: 1.7,
  });

  const taillightLens = new THREE.MeshPhysicalMaterial({
    name: 'Glass_TaillightSmoked',
    color: new THREE.Color('#240508'),
    metalness: 0.0,
    roughness: 0.045,
    ior: 1.52,
    transmission: isSoftwareGl ? 0 : 0.78,
    thickness: 0.025,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: isSoftwareGl ? 0.36 : 1.0,
    depthWrite: false,
    envMapIntensity: 1.55,
  });

  const exteriorTrim = new THREE.MeshPhysicalMaterial({
    name: 'Trim_Exterior',
    color: new THREE.Color(initialVariant.trimColor),
    metalness: initialVariant.trimMetalness,
    roughness: initialVariant.trimRoughness,
    clearcoat: 0.85,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.35,
  });

  const panelGap = new THREE.MeshStandardMaterial({
    name: 'Body_PanelShutLine',
    color: new THREE.Color('#06070a'),
    metalness: 0.05,
    roughness: 0.92,
    envMapIntensity: 0.2,
  });

  const carbonFiber = new THREE.MeshPhysicalMaterial({
    name: 'Carbon_AeroWeave',
    color: new THREE.Color('#ffffff'),
    map: textures.carbonAlbedo,
    bumpMap: textures.carbonBump,
    bumpScale: 0.005,
    metalness: 0.25,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.3,
  });

  const grilleHoneycomb = new THREE.MeshStandardMaterial({
    name: 'Grille_HoneycombMesh',
    color: new THREE.Color('#ffffff'),
    map: textures.honeycombAlbedo,
    bumpMap: textures.honeycombBump,
    bumpScale: 0.036,
    metalness: 0.45,
    roughness: 0.32,
    envMapIntensity: 1.05,
  });

  const matteBlackPlastic = new THREE.MeshStandardMaterial({
    name: 'Chassis_MatteComposite',
    color: new THREE.Color('#0e1014'),
    metalness: 0.06,
    roughness: 0.82,
    envMapIntensity: 0.4,
  });

  const ledHeadlightDrl = new THREE.MeshStandardMaterial({
    name: 'LED_MatrixDRL',
    color: new THREE.Color('#f5fbff'),
    emissive: new THREE.Color('#e8f5ff'),
    emissiveIntensity: 3.6,
    metalness: 0.05,
    roughness: 0.1,
  });

  const ledHeadlightProjector = new THREE.MeshStandardMaterial({
    name: 'LED_LaserProjector',
    color: new THREE.Color('#d8ecff'),
    emissive: new THREE.Color('#a8d6ff'),
    emissiveIntensity: 2.8,
    metalness: 0.3,
    roughness: 0.14,
  });

  const ledLaserAccent = new THREE.MeshStandardMaterial({
    name: 'LED_LaserBlueAccent',
    color: new THREE.Color('#38a3ff'),
    emissive: new THREE.Color('#1d8cff'),
    emissiveIntensity: 3.2,
    metalness: 0.1,
    roughness: 0.12,
  });

  const oledTaillight = new THREE.MeshStandardMaterial({
    name: 'OLED_TailLightBar',
    color: new THREE.Color('#ff1826'),
    emissive: new THREE.Color('#ff1220'),
    emissiveIntensity: 4.0,
    metalness: 0.08,
    roughness: 0.14,
  });

  const ledTurnSignalLeft = new THREE.MeshStandardMaterial({
    name: 'LED_TurnSignal_Left',
    color: new THREE.Color('#2c1805'),
    emissive: new THREE.Color('#ff8c00'),
    emissiveIntensity: 0.0,
    metalness: 0.12,
    roughness: 0.18,
  });

  const ledTurnSignalRight = new THREE.MeshStandardMaterial({
    name: 'LED_TurnSignal_Right',
    color: new THREE.Color('#2c1805'),
    emissive: new THREE.Color('#ff8c00'),
    emissiveIntensity: 0.0,
    metalness: 0.12,
    roughness: 0.18,
  });

  const wheelAlloy = new THREE.MeshPhysicalMaterial({
    name: 'Wheel_ForgedAlloy',
    color: new THREE.Color(initialVariant.wheelFinishColor),
    metalness: initialVariant.wheelMetalness,
    roughness: initialVariant.wheelRoughness,
    clearcoat: 0.75,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.55,
  });

  const wheelSpokePocket = new THREE.MeshPhysicalMaterial({
    name: 'Wheel_TitaniumPocket',
    color: new THREE.Color('#232730'),
    metalness: 0.85,
    roughness: 0.28,
    clearcoat: 0.5,
    envMapIntensity: 1.15,
  });

  const wheelInnerBarrel = new THREE.MeshStandardMaterial({
    name: 'Wheel_InnerBarrel',
    color: new THREE.Color('#14171d'),
    metalness: 0.72,
    roughness: 0.36,
    envMapIntensity: 0.9,
  });

  const tireRubber = new THREE.MeshStandardMaterial({
    name: 'Tire_PerformanceRubber',
    color: new THREE.Color('#16181c'),
    bumpMap: textures.tireTreadBump,
    bumpScale: 0.015,
    metalness: 0.02,
    roughness: 0.86,
    envMapIntensity: 0.32,
  });

  const brakeRotor = new THREE.MeshStandardMaterial({
    name: 'BrakeRotor_CarbonCeramic',
    color: new THREE.Color('#ffffff'),
    map: textures.brakeRotorAlbedo,
    roughnessMap: textures.brakeRotorRoughness,
    metalness: 0.84,
    roughness: 0.38,
    envMapIntensity: 1.2,
  });

  const brakeCaliper = new THREE.MeshPhysicalMaterial({
    name: 'BrakeCaliper_Accent',
    color: new THREE.Color(initialVariant.caliperColor),
    metalness: 0.32,
    roughness: 0.22,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.15,
  });

  const exhaustChrome = new THREE.MeshPhysicalMaterial({
    name: 'Exhaust_BrushedChrome',
    color: new THREE.Color('#d8dde6'),
    metalness: 0.96,
    roughness: 0.14,
    clearcoat: 0.45,
    envMapIntensity: 1.6,
  });

  const interiorLeather = new THREE.MeshStandardMaterial({
    name: 'Interior_NappaLeather',
    color: new THREE.Color('#1a1d24'),
    metalness: 0.04,
    roughness: 0.58,
    envMapIntensity: 0.55,
  });

  const interiorAlcantara = new THREE.MeshStandardMaterial({
    name: 'Interior_Alcantara',
    color: new THREE.Color('#12141a'),
    metalness: 0.0,
    roughness: 0.92,
    envMapIntensity: 0.28,
  });

  const interiorScreen = new THREE.MeshStandardMaterial({
    name: 'Interior_CockpitDisplay',
    color: new THREE.Color('#0c1320'),
    emissive: new THREE.Color('#2d68b8'),
    emissiveIntensity: 0.65,
    metalness: 0.1,
    roughness: 0.12,
  });

  const interiorAmbient = new THREE.MeshStandardMaterial({
    name: 'Interior_AmbientLED',
    color: new THREE.Color('#ff2b3d'),
    emissive: new THREE.Color('#ff1c30'),
    emissiveIntensity: 1.4,
    metalness: 0.0,
    roughness: 0.2,
  });

  const allMaterials: THREE.Material[] = [
    bodyPaint,
    panoramicRoof,
    cabinGlass,
    headlightLens,
    taillightLens,
    exteriorTrim,
    panelGap,
    carbonFiber,
    grilleHoneycomb,
    matteBlackPlastic,
    ledHeadlightDrl,
    ledHeadlightProjector,
    ledLaserAccent,
    oledTaillight,
    ledTurnSignalLeft,
    ledTurnSignalRight,
    wheelAlloy,
    wheelSpokePocket,
    wheelInnerBarrel,
    tireRubber,
    brakeRotor,
    brakeCaliper,
    exhaustChrome,
    interiorLeather,
    interiorAlcantara,
    interiorScreen,
    interiorAmbient,
  ];

  const applyVariant = (
    variant: PaintVariantSpec,
    overrides: PbrOverrides,
    lightsOn: boolean,
    softwareGl: boolean,
  ) => {
    bodyPaint.color.set(variant.paintColor);
    bodyPaint.metalness = overrides.metalness;
    bodyPaint.roughness = overrides.roughness;
    bodyPaint.clearcoat = overrides.clearcoat;
    bodyPaint.clearcoatRoughness = variant.clearcoatRoughness;
    bodyPaint.iridescence = overrides.iridescence;
    bodyPaint.iridescenceIOR = variant.iridescenceIOR;
    Object.assign(bodyPaint, {
      iridescenceThicknessMinimum: variant.iridescenceThicknessRange[0],
      iridescenceThicknessMaximum: variant.iridescenceThicknessRange[1],
    });

    brakeCaliper.color.set(variant.caliperColor);
    exteriorTrim.color.set(variant.trimColor);
    exteriorTrim.metalness = variant.trimMetalness;
    exteriorTrim.roughness = variant.trimRoughness;

    wheelAlloy.color.set(variant.wheelFinishColor);
    wheelAlloy.metalness = variant.wheelMetalness;
    wheelAlloy.roughness = variant.wheelRoughness;

    if (softwareGl) {
      cabinGlass.transmission = 0;
      cabinGlass.opacity = Math.max(0.32, Math.min(0.86, 1 - overrides.glassTransmission * 0.62));
    } else {
      cabinGlass.transmission = overrides.glassTransmission;
      cabinGlass.opacity = 1.0;
    }

    const emissiveScale = lightsOn ? overrides.emissiveStrength : 0.0;
    ledHeadlightDrl.emissiveIntensity = emissiveScale;
    ledHeadlightProjector.emissiveIntensity = emissiveScale * 0.78;
    ledLaserAccent.emissiveIntensity = lightsOn ? Math.max(0.8, emissiveScale * 0.9) : 0.0;
    oledTaillight.emissiveIntensity = emissiveScale * 1.18;
    interiorScreen.emissiveIntensity = lightsOn ? 0.65 : 0.08;
    interiorAmbient.emissiveIntensity = lightsOn ? 1.4 : 0.0;
  };

  const amberOffColor = new THREE.Color('#2c1805');
  const amberOnColor = new THREE.Color('#ffb824');

  const setTurnSignalLevels = (leftLevel: number, rightLevel: number, emissiveStrength: number) => {
    const peak = Math.max(2.8, emissiveStrength * 1.45);
    const l = Math.max(0, Math.min(1, leftLevel));
    const r = Math.max(0, Math.min(1, rightLevel));

    ledTurnSignalLeft.color.copy(amberOffColor).lerp(amberOnColor, l);
    ledTurnSignalLeft.emissiveIntensity = l * peak;

    ledTurnSignalRight.color.copy(amberOffColor).lerp(amberOnColor, r);
    ledTurnSignalRight.emissiveIntensity = r * peak;
  };

  const setWireframe = (enabled: boolean) => {
    for (const mat of allMaterials) {
      if ('wireframe' in mat) {
        (mat as THREE.MeshStandardMaterial).wireframe = enabled;
      }
    }
  };

  return {
    bodyPaint,
    panoramicRoof,
    cabinGlass,
    headlightLens,
    taillightLens,
    exteriorTrim,
    panelGap,
    carbonFiber,
    grilleHoneycomb,
    matteBlackPlastic,
    ledHeadlightDrl,
    ledHeadlightProjector,
    ledLaserAccent,
    oledTaillight,
    ledTurnSignalLeft,
    ledTurnSignalRight,
    wheelAlloy,
    wheelSpokePocket,
    wheelInnerBarrel,
    tireRubber,
    brakeRotor,
    brakeCaliper,
    exhaustChrome,
    interiorLeather,
    interiorAlcantara,
    interiorScreen,
    interiorAmbient,
    allMaterials,
    applyVariant,
    setTurnSignalLevels,
    setWireframe,
    dispose: () => {
      for (const m of allMaterials) m.dispose();
    },
  };
}
