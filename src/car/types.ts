export type VariantId =
  | 'slate_grey'
  | 'obsidian_black'
  | 'crimson_red'
  | 'emerald_green'
  | 'nebula_iridescent'
  | 'pearl_white';

export type CameraPresetId =
  | 'hero_front'
  | 'side_profile'
  | 'rear_quarter'
  | 'top_widebody'
  | 'wheel_detail'
  | 'cockpit_angle';

export type StudioLightingId = 'dark_showroom' | 'twilight_contrast' | 'clean_cyclorama';

export type DockTabId = 'variants' | 'pbr' | 'camera' | 'mechanics';

export type TurnSignalMode = 'off' | 'left' | 'right' | 'hazard';

export interface PaintVariantSpec {
  id: VariantId;
  name: string;
  gltfName: string;
  subtitle: string;
  swatchHex: string;
  accentHex: string;
  paintColor: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  iridescence: number;
  iridescenceIOR: number;
  iridescenceThicknessRange: [number, number];
  caliperColor: string;
  trimColor: string;
  trimMetalness: number;
  trimRoughness: number;
  wheelFinishColor: string;
  wheelMetalness: number;
  wheelRoughness: number;
}

export interface PbrOverrides {
  clearcoat: number;
  iridescence: number;
  metalness: number;
  roughness: number;
  glassTransmission: number;
  emissiveStrength: number;
}

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  shortcut: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface StudioLightingPreset {
  id: StudioLightingId;
  label: string;
  isLightTheme: boolean;
  backgroundHex: string;
  floorHex: string;
  floorRoughness: number;
  floorMetalness: number;
  keyColor: string;
  keyIntensity: number;
  keyPosition: [number, number, number];
  rimColor: string;
  rimIntensity: number;
  rimPosition: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  envIntensity: number;
  exposure: number;
}

export interface CarStats {
  partCount: number;
  meshCount: number;
  triangleCount: number;
  extensions: string[];
}

export interface ExportState {
  status: 'idle' | 'exporting' | 'done' | 'error';
  fileName?: string;
  sizeBytes?: number;
  errorMessage?: string;
}
