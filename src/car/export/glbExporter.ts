import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import type { SportbackCarRig } from '../buildSportbackCar';
import type { CarMaterialLibrary } from '../materials';
import type { PaintVariantSpec, PbrOverrides, VariantId } from '../types';
import { patchGlbWithMaterialVariants } from './glbVariantsPatcher';
import { buildWheelRollAnimationClip } from './wheelAnimation';

export interface GlbExportResult {
  fileName: string;
  sizeBytes: number;
}

/**
 * Exports the procedural Widebody Sportback 3D hierarchy as a standard Khronos glTF 2.0
 * binary (.glb) asset with:
 * - Spec-compliant TRS (`translation`/`rotation`/`scale`) node transforms (`trs: true`)
 * - Factory-aligned rest pose (all 4 wheels flush on Y = 0.00, unexploded, zeroed spin/steer)
 * - Embedded continuous forward `Wheel_Roll` glTF animation targeting all 4 wheel spin hubs
 * - Full PBR extensions (clearcoat, iridescence, transmission, emissive_strength, and all 6 KHR_materials_variants)
 */
export async function exportCarToGlb(
  carRig: SportbackCarRig,
  materials: CarMaterialLibrary,
  variants: readonly PaintVariantSpec[],
  activeVariantId: VariantId,
  overrides: PbrOverrides,
): Promise<GlbExportResult> {
  // Temporarily ensure optical transmission is written to the exported glTF even when running on software WebGL
  const prevCabinTrans = materials.cabinGlass.transmission;
  const prevCabinOpacity = materials.cabinGlass.opacity;
  const prevHeadTrans = materials.headlightLens.transmission;
  const prevHeadOpacity = materials.headlightLens.opacity;
  const prevTailTrans = materials.taillightLens.transmission;
  const prevTailOpacity = materials.taillightLens.opacity;

  // Snapshot interactive preview transforms so exported .glb is always clean rest pose
  const prevExplodePositions = carRig.explodableParts.map((p) => p.object.position.clone());
  const prevWheelSpins = carRig.wheels.map((w) => w.spinGroup.rotation.x);
  const prevWheelSteers = carRig.wheels.map((w) => (w.steerPivot ? w.steerPivot.rotation.y : 0));
  const prevSteerWheelZ = carRig.steeringWheel.rotation.z;
  const prevSpoilerPos = carRig.spoilerBladePivot.position.clone();
  const prevSpoilerRotX = carRig.spoilerBladePivot.rotation.x;

  materials.cabinGlass.transmission = overrides.glassTransmission;
  materials.cabinGlass.opacity = 1.0;
  materials.headlightLens.transmission = 0.92;
  materials.headlightLens.opacity = 1.0;
  materials.taillightLens.transmission = 0.78;
  materials.taillightLens.opacity = 1.0;

  for (const part of carRig.explodableParts) {
    part.object.position.copy(part.basePos);
  }
  for (const w of carRig.wheels) {
    w.spinGroup.rotation.set(0, 0, 0);
    if (w.steerPivot) {
      w.steerPivot.rotation.set(0, 0, 0);
    }
  }
  carRig.steeringWheel.rotation.z = 0;
  carRig.spoilerBladePivot.position.set(prevSpoilerPos.x, carRig.spoilerBaseY, -2.30);
  carRig.spoilerBladePivot.rotation.x = 0;
  carRig.root.updateMatrixWorld(true);

  const wheelRollClip = buildWheelRollAnimationClip(carRig.wheels, 2.0);

  try {
    const exporter = new GLTFExporter();
    const rawBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      exporter.parse(
        carRig.root,
        (result) => {
          if (result instanceof ArrayBuffer) {
            resolve(result);
          } else {
            reject(new Error('GLTFExporter did not return binary ArrayBuffer'));
          }
        },
        (err) => reject(err instanceof Error ? err : new Error(String(err))),
        {
          binary: true,
          trs: true,
          onlyVisible: true,
          includeCustomExtensions: false,
          animations: [wheelRollClip],
        },
      );
    });

    // Embed Khronos KHR_materials_variants directly into the .glb container
    const finalGlb = patchGlbWithMaterialVariants(rawBuffer, variants, activeVariantId);

    const fileName = 'Sportback-Concept-glTF2.glb';
    const blob = new Blob([finalGlb], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);

    return {
      fileName,
      sizeBytes: finalGlb.byteLength,
    };
  } finally {
    materials.cabinGlass.transmission = prevCabinTrans;
    materials.cabinGlass.opacity = prevCabinOpacity;
    materials.headlightLens.transmission = prevHeadTrans;
    materials.headlightLens.opacity = prevHeadOpacity;
    materials.taillightLens.transmission = prevTailTrans;
    materials.taillightLens.opacity = prevTailOpacity;

    carRig.explodableParts.forEach((p, idx) => {
      p.object.position.copy(prevExplodePositions[idx]);
    });
    carRig.wheels.forEach((w, idx) => {
      w.spinGroup.rotation.x = prevWheelSpins[idx];
      if (w.steerPivot) {
        w.steerPivot.rotation.y = prevWheelSteers[idx];
      }
    });
    carRig.steeringWheel.rotation.z = prevSteerWheelZ;
    carRig.spoilerBladePivot.position.copy(prevSpoilerPos);
    carRig.spoilerBladePivot.rotation.x = prevSpoilerRotX;
    carRig.root.updateMatrixWorld(true);
  }
}
