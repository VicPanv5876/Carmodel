import type { PaintVariantSpec, VariantId } from '../types';

const GLB_MAGIC = 0x46546c67; // "glTF"
const GLB_VERSION = 2;
const CHUNK_JSON = 0x4e4f534a; // "JSON"
const CHUNK_BIN = 0x004e4942; // "BIN\0"

function hexToLinearRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return [toLinear(r), toLinear(g), toLinear(b)];
}

function align4(length: number): number {
  return (length + 3) & ~3;
}

interface GltfMaterialJson {
  name?: string;
  pbrMetallicRoughness?: {
    baseColorFactor?: number[];
    metallicFactor?: number;
    roughnessFactor?: number;
  };
  extensions?: Record<string, unknown>;
  [key: string]: unknown;
}

interface GltfPrimitiveJson {
  material?: number;
  extensions?: Record<string, unknown>;
  [key: string]: unknown;
}

interface GltfMeshJson {
  name?: string;
  primitives?: GltfPrimitiveJson[];
  [key: string]: unknown;
}

interface GltfRootJson {
  extensionsUsed?: string[];
  extensions?: Record<string, unknown>;
  materials?: GltfMaterialJson[];
  meshes?: GltfMeshJson[];
  [key: string]: unknown;
}

/**
 * Patches an exported binary glTF 2.0 (.glb) buffer to embed the official Khronos
 * `KHR_materials_variants` extension with all studio paint, caliper, trim, and wheel
 * finish variants—matching the structure of KhronosGroup/glTF-Sample-Assets CarConcept.glb.
 */
export function patchGlbWithMaterialVariants(
  glbBuffer: ArrayBuffer,
  variants: readonly PaintVariantSpec[],
  activeVariantId: VariantId,
): ArrayBuffer {
  const view = new DataView(glbBuffer);
  if (glbBuffer.byteLength < 20) {
    throw new Error('Invalid GLB buffer: too short');
  }
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  if (magic !== GLB_MAGIC || version !== GLB_VERSION) {
    throw new Error('Invalid GLB header');
  }

  let offset = 12;
  let jsonBytes: Uint8Array | null = null;
  let binBytes: Uint8Array | null = null;

  while (offset + 8 <= glbBuffer.byteLength) {
    const chunkLen = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    const chunkData = new Uint8Array(glbBuffer, offset + 8, chunkLen);
    if (chunkType === CHUNK_JSON) {
      jsonBytes = chunkData;
    } else if (chunkType === CHUNK_BIN) {
      binBytes = chunkData;
    }
    offset += 8 + chunkLen;
  }

  if (!jsonBytes) {
    throw new Error('GLB missing JSON chunk');
  }

  const decoder = new TextDecoder('utf-8');
  const gltf: GltfRootJson = JSON.parse(decoder.decode(jsonBytes));
  gltf.materials = gltf.materials ?? [];
  gltf.meshes = gltf.meshes ?? [];
  gltf.extensionsUsed = gltf.extensionsUsed ?? [];
  gltf.extensions = gltf.extensions ?? {};

  if (!gltf.extensionsUsed.includes('KHR_materials_variants')) {
    gltf.extensionsUsed.push('KHR_materials_variants');
  }

  // Register official KHR_materials_variants declarations
  gltf.extensions.KHR_materials_variants = {
    variants: variants.map((v) => ({ name: v.gltfName })),
  };

  // Locate base material indices by canonical names set in materials.ts
  const findMatIndex = (targetName: string) =>
    gltf.materials!.findIndex((m) => m.name === targetName);

  const paintBaseIdx = findMatIndex('CarPaint_Body');
  const caliperBaseIdx = findMatIndex('BrakeCaliper_Accent');
  const trimBaseIdx = findMatIndex('Trim_Exterior');
  const wheelBaseIdx = findMatIndex('Wheel_ForgedAlloy');

  const cloneMat = (idx: number): GltfMaterialJson =>
    JSON.parse(JSON.stringify(gltf.materials![idx]));

  const variantMatMaps = {
    paint: new Map<number, number>(),
    caliper: new Map<number, number>(),
    trim: new Map<number, number>(),
    wheel: new Map<number, number>(),
  };

  variants.forEach((variant, variantIdx) => {
    const isActive = variant.id === activeVariantId;

    if (paintBaseIdx >= 0) {
      if (isActive) {
        variantMatMaps.paint.set(variantIdx, paintBaseIdx);
      } else {
        const mat = cloneMat(paintBaseIdx);
        mat.name = `CarPaint_${variant.gltfName}`;
        const [r, g, b] = hexToLinearRgb(variant.paintColor);
        mat.pbrMetallicRoughness = {
          ...(mat.pbrMetallicRoughness ?? {}),
          baseColorFactor: [r, g, b, 1],
          metallicFactor: variant.metalness,
          roughnessFactor: variant.roughness,
        };
        mat.extensions = {
          ...(mat.extensions ?? {}),
          KHR_materials_clearcoat: {
            clearcoatFactor: variant.clearcoat,
            clearcoatRoughnessFactor: variant.clearcoatRoughness,
          },
          KHR_materials_iridescence: {
            iridescenceFactor: variant.iridescence,
            iridescenceIor: variant.iridescenceIOR,
            iridescenceThicknessMinimum: variant.iridescenceThicknessRange[0],
            iridescenceThicknessMaximum: variant.iridescenceThicknessRange[1],
          },
        };
        const newIdx = gltf.materials!.push(mat) - 1;
        variantMatMaps.paint.set(variantIdx, newIdx);
      }
    }

    if (caliperBaseIdx >= 0) {
      if (isActive) {
        variantMatMaps.caliper.set(variantIdx, caliperBaseIdx);
      } else {
        const mat = cloneMat(caliperBaseIdx);
        mat.name = `BrakeCaliper_${variant.gltfName}`;
        const [r, g, b] = hexToLinearRgb(variant.caliperColor);
        mat.pbrMetallicRoughness = {
          ...(mat.pbrMetallicRoughness ?? {}),
          baseColorFactor: [r, g, b, 1],
        };
        const newIdx = gltf.materials!.push(mat) - 1;
        variantMatMaps.caliper.set(variantIdx, newIdx);
      }
    }

    if (trimBaseIdx >= 0) {
      if (isActive) {
        variantMatMaps.trim.set(variantIdx, trimBaseIdx);
      } else {
        const mat = cloneMat(trimBaseIdx);
        mat.name = `Trim_${variant.gltfName}`;
        const [r, g, b] = hexToLinearRgb(variant.trimColor);
        mat.pbrMetallicRoughness = {
          ...(mat.pbrMetallicRoughness ?? {}),
          baseColorFactor: [r, g, b, 1],
          metallicFactor: variant.trimMetalness,
          roughnessFactor: variant.trimRoughness,
        };
        const newIdx = gltf.materials!.push(mat) - 1;
        variantMatMaps.trim.set(variantIdx, newIdx);
      }
    }

    if (wheelBaseIdx >= 0) {
      if (isActive) {
        variantMatMaps.wheel.set(variantIdx, wheelBaseIdx);
      } else {
        const mat = cloneMat(wheelBaseIdx);
        mat.name = `Wheel_${variant.gltfName}`;
        const [r, g, b] = hexToLinearRgb(variant.wheelFinishColor);
        mat.pbrMetallicRoughness = {
          ...(mat.pbrMetallicRoughness ?? {}),
          baseColorFactor: [r, g, b, 1],
          metallicFactor: variant.wheelMetalness,
          roughnessFactor: variant.wheelRoughness,
        };
        const newIdx = gltf.materials!.push(mat) - 1;
        variantMatMaps.wheel.set(variantIdx, newIdx);
      }
    }
  });

  // Attach KHR_materials_variants mappings to matching mesh primitives
  const attachMappings = (prim: GltfPrimitiveJson, map: Map<number, number>) => {
    const mappings = Array.from(map.entries()).map(([variantIndex, materialIndex]) => ({
      material: materialIndex,
      variants: [variantIndex],
    }));
    prim.extensions = {
      ...(prim.extensions ?? {}),
      KHR_materials_variants: { mappings },
    };
  };

  for (const mesh of gltf.meshes) {
    for (const prim of mesh.primitives ?? []) {
      if (prim.material === paintBaseIdx && paintBaseIdx >= 0) {
        attachMappings(prim, variantMatMaps.paint);
      } else if (prim.material === caliperBaseIdx && caliperBaseIdx >= 0) {
        attachMappings(prim, variantMatMaps.caliper);
      } else if (prim.material === trimBaseIdx && trimBaseIdx >= 0) {
        attachMappings(prim, variantMatMaps.trim);
      } else if (prim.material === wheelBaseIdx && wheelBaseIdx >= 0) {
        attachMappings(prim, variantMatMaps.wheel);
      }
    }
  }

  // Ensure clearcoat & iridescence are listed in extensionsUsed when present
  if (!gltf.extensionsUsed.includes('KHR_materials_clearcoat')) {
    gltf.extensionsUsed.push('KHR_materials_clearcoat');
  }
  if (!gltf.extensionsUsed.includes('KHR_materials_iridescence')) {
    gltf.extensionsUsed.push('KHR_materials_iridescence');
  }

  // Re-pack binary GLB with spec-compliant 4-byte chunk alignment
  const encoder = new TextEncoder();
  const rawJson = encoder.encode(JSON.stringify(gltf));
  const paddedJsonLen = align4(rawJson.byteLength);
  const paddedBinLen = binBytes ? align4(binBytes.byteLength) : 0;

  const totalByteLength =
    12 + 8 + paddedJsonLen + (binBytes ? 8 + paddedBinLen : 0);

  const out = new ArrayBuffer(totalByteLength);
  const outView = new DataView(out);
  const outBytes = new Uint8Array(out);

  // Header
  outView.setUint32(0, GLB_MAGIC, true);
  outView.setUint32(4, GLB_VERSION, true);
  outView.setUint32(8, totalByteLength, true);

  // JSON chunk (pad with 0x20 space)
  outView.setUint32(12, paddedJsonLen, true);
  outView.setUint32(16, CHUNK_JSON, true);
  outBytes.set(rawJson, 20);
  outBytes.fill(0x20, 20 + rawJson.byteLength, 20 + paddedJsonLen);

  // BIN chunk (pad with 0x00)
  if (binBytes) {
    const binHeaderOffset = 20 + paddedJsonLen;
    outView.setUint32(binHeaderOffset, paddedBinLen, true);
    outView.setUint32(binHeaderOffset + 4, CHUNK_BIN, true);
    outBytes.set(binBytes, binHeaderOffset + 8);
  }

  return out;
}
