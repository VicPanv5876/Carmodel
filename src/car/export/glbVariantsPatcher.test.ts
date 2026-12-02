import test from 'node:test';
import assert from 'node:assert/strict';
import { PAINT_VARIANTS } from '../variants';
import { patchGlbWithMaterialVariants } from './glbVariantsPatcher';

function createMinimalGlb(gltfObj: Record<string, unknown>, binPayload: Uint8Array): ArrayBuffer {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(gltfObj));
  const paddedJsonLen = (jsonBytes.byteLength + 3) & ~3;
  const paddedBinLen = (binPayload.byteLength + 3) & ~3;
  const totalLen = 12 + 8 + paddedJsonLen + 8 + paddedBinLen;

  const buf = new ArrayBuffer(totalLen);
  const view = new DataView(buf);
  const u8 = new Uint8Array(buf);

  view.setUint32(0, 0x46546c67, true); // glTF
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLen, true);

  view.setUint32(12, paddedJsonLen, true);
  view.setUint32(16, 0x4e4f534a, true); // JSON
  u8.set(jsonBytes, 20);
  u8.fill(0x20, 20 + jsonBytes.byteLength, 20 + paddedJsonLen);

  const binOff = 20 + paddedJsonLen;
  view.setUint32(binOff, paddedBinLen, true);
  view.setUint32(binOff + 4, 0x004e4942, true); // BIN
  u8.set(binPayload, binOff + 8);
  return buf;
}

test('patchGlbWithMaterialVariants embeds valid KHR_materials_variants and preserves 4-byte GLB alignment', () => {
  const sampleBin = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const sampleGltf = {
    asset: { version: '2.0' },
    materials: [
      {
        name: 'CarPaint_Body',
        pbrMetallicRoughness: { baseColorFactor: [0.5, 0.5, 0.5, 1], metallicFactor: 0.3, roughnessFactor: 0.2 },
      },
      {
        name: 'BrakeCaliper_Accent',
        pbrMetallicRoughness: { baseColorFactor: [0.8, 0.1, 0.1, 1] },
      },
    ],
    meshes: [
      { name: 'Body_LowerShell', primitives: [{ material: 0 }] },
      { name: 'BrakeCaliper_FL', primitives: [{ material: 1 }] },
    ],
  };

  const input = createMinimalGlb(sampleGltf, sampleBin);
  const patched = patchGlbWithMaterialVariants(input, PAINT_VARIANTS, 'slate_grey');

  const view = new DataView(patched);
  assert.equal(view.getUint32(0, true), 0x46546c67, 'Valid glTF magic');
  assert.equal(view.getUint32(4, true), 2, 'glTF version 2');
  assert.equal(view.getUint32(8, true), patched.byteLength, 'Header length matches actual buffer byteLength');
  assert.equal(patched.byteLength % 4, 0, 'Total GLB length is 4-byte aligned');

  const jsonLen = view.getUint32(12, true);
  assert.equal(jsonLen % 4, 0, 'JSON chunk length is 4-byte aligned');
  assert.equal(view.getUint32(16, true), 0x4e4f534a, 'JSON chunk type intact');

  const parsed = JSON.parse(new TextDecoder().decode(new Uint8Array(patched, 20, jsonLen)));
  assert.ok(parsed.extensionsUsed.includes('KHR_materials_variants'));
  assert.equal(parsed.extensions.KHR_materials_variants.variants.length, PAINT_VARIANTS.length);

  // Verify body primitive has 6 variant mappings
  const bodyMappings = parsed.meshes[0].primitives[0].extensions.KHR_materials_variants.mappings;
  assert.equal(bodyMappings.length, PAINT_VARIANTS.length);

  // Verify BIN chunk preserved after JSON chunk
  const binOff = 20 + jsonLen;
  const binLen = view.getUint32(binOff, true);
  assert.equal(view.getUint32(binOff + 4, true), 0x004e4942, 'BIN chunk type intact');
  assert.equal(binLen % 4, 0, 'BIN chunk length is 4-byte aligned');
  const binOut = new Uint8Array(patched, binOff + 8, sampleBin.byteLength);
  assert.deepEqual(Array.from(binOut), Array.from(sampleBin), 'BIN payload bytes preserved verbatim');
});
