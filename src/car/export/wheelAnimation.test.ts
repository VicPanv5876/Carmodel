import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildSportbackCar } from '../buildSportbackCar';
import { createCarMaterialLibrary } from '../materials';
import { CAR_DIMS } from '../geometry/sportbackProfile';
import { PAINT_VARIANTS } from '../variants';
import { buildWheelRollAnimationClip } from './wheelAnimation';

function createTestRig() {
  const dummyTextures = {
    paintFlakeNormal: null,
    carbonWeaveColor: null,
    carbonWeaveRoughness: null,
    carbonWeaveNormal: null,
    tireTreadBump: null,
    tireTreadRoughness: null,
    brakeRotorColor: null,
    brakeRotorRoughness: null,
    grilleHoneycombColor: null,
    grilleHoneycombBump: null,
    leatherNormal: null,
    studioFloorRoughness: null,
    contactShadowAlpha: null,
    dispose: () => {},
  } as unknown as Parameters<typeof createCarMaterialLibrary>[0];

  const materials = createCarMaterialLibrary(dummyTextures, PAINT_VARIANTS[0], true);
  return buildSportbackCar(materials);
}

test('wheel hierarchy isolates axle-centered pivots with zero origin-centered Wheel_* traps', () => {
  const rig = createTestRig();
  rig.root.updateMatrixWorld(true);

  const originWheelNamedNodes: string[] = [];
  const wheelRootNodes: THREE.Object3D[] = [];

  rig.root.traverse((obj) => {
    const wp = new THREE.Vector3();
    obj.getWorldPosition(wp);
    if (/wheel/i.test(obj.name) && obj.name !== 'Interior_SteeringWheel') {
      if (wp.length() < 0.01) {
        originWheelNamedNodes.push(obj.name);
      }
    }
    if (/^Wheel_(FL|FR|RL|RR)$/.test(obj.name)) {
      wheelRootNodes.push(obj);
    }
    if (/^BrakeCaliper_/.test(obj.name)) {
      assert.equal(obj.quaternion.x, 0, `${obj.name} should have identity rotation`);
      assert.equal(obj.quaternion.y, 0);
      assert.equal(obj.quaternion.z, 0);
      assert.equal(obj.quaternion.w, 1);
    }
  });

  assert.deepEqual(
    originWheelNamedNodes,
    [],
    'No origin-centered container node should contain "wheel" in its name',
  );
  assert.equal(wheelRootNodes.length, 4);

  // Only front wheels have SteerPivot; rear wheels roll directly under Wheel_RL / Wheel_RR
  const frontWheels = rig.wheels.filter((w) => w.isFront);
  const rearWheels = rig.wheels.filter((w) => !w.isFront);
  assert.equal(frontWheels.length, 2);
  assert.equal(rearWheels.length, 2);
  for (const fw of frontWheels) {
    assert.ok(fw.steerPivot !== null, `${fw.root.name} must have a SteerPivot`);
    assert.equal(fw.spinGroup.parent, fw.steerPivot);
  }
  for (const rw of rearWheels) {
    assert.equal(rw.steerPivot, null, `${rw.root.name} must not have a phantom SteerPivot`);
    assert.equal(rw.spinGroup.parent, rw.root);
  }
});

test('rolling all 4 wheels (via SpinGroup OR Wheel_* root) keeps front & rear strictly locked at axle height Y=0.36m', () => {
  const rig = createTestRig();

  // Test 1: Spin via Wheel_*_SpinGroup (internal app & embedded Wheel_Roll animation path)
  for (const angle of [0, Math.PI * 0.35, Math.PI * 0.5, Math.PI, Math.PI * 1.65]) {
    for (const w of rig.wheels) {
      w.spinGroup.rotation.x = angle;
    }
    rig.root.updateMatrixWorld(true);

    for (const w of rig.wheels) {
      const box = new THREE.Box3().setFromObject(w.spinGroup);
      const center = new THREE.Vector3();
      box.getCenter(center);

      const expectedZ = w.isFront ? CAR_DIMS.zFrontAxle : CAR_DIMS.zRearAxle;
      assert.ok(
        Math.abs(center.y - CAR_DIMS.wheelRadius) < 0.002,
        `${w.root.name} center Y drifted to ${center.y} at angle ${angle}`,
      );
      assert.ok(
        Math.abs(center.z - expectedZ) < 0.002,
        `${w.root.name} center Z drifted to ${center.z} at angle ${angle}`,
      );

      // Compute exact transformed vertex Y range across every mesh in spinGroup (not AABB corner expansion)
      let minVertexY = Infinity;
      let maxVertexY = -Infinity;
      const v = new THREE.Vector3();
      w.spinGroup.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const posAttr = child.geometry.attributes.position;
          for (let i = 0; i < posAttr.count; i++) {
            v.fromBufferAttribute(posAttr, i).applyMatrix4(child.matrixWorld);
            if (v.y < minVertexY) minVertexY = v.y;
            if (v.y > maxVertexY) maxVertexY = v.y;
          }
        }
      });
      assert.ok(
        Math.abs(minVertexY) < 0.003,
        `${w.root.name} tire bottom must remain flush at Y=0, got ${minVertexY} at angle ${angle}`,
      );
      assert.ok(
        Math.abs(maxVertexY - CAR_DIMS.wheelRadius * 2) < 0.003,
        `${w.root.name} tire top must remain at 2R=${CAR_DIMS.wheelRadius * 2}, got ${maxVertexY}`,
      );
    }
  }

  // Test 2: Spin directly on Wheel_FL/FR/RL/RR roots (external engine generic wheel-spin path)
  for (const w of rig.wheels) {
    w.spinGroup.rotation.x = 0;
    w.root.rotation.x = Math.PI * 0.72;
  }
  rig.root.updateMatrixWorld(true);

  for (const w of rig.wheels) {
    const wp = new THREE.Vector3();
    w.spinGroup.getWorldPosition(wp);
    assert.ok(
      Math.abs(wp.y - CAR_DIMS.wheelRadius) < 1e-6,
      `${w.root.name} world Y lifted to ${wp.y} when rotating wheel root`,
    );
  }
});

test('buildWheelRollAnimationClip produces monotonic forward +X quaternion tracks for all 4 wheels', () => {
  const rig = createTestRig();
  const clip = buildWheelRollAnimationClip(rig.wheels, 2.0);

  assert.equal(clip.name, 'Wheel_Roll');
  assert.equal(clip.tracks.length, 4);

  for (const track of clip.tracks) {
    assert.equal(track.times.length, 5);
    assert.equal(track.values.length, 20);
    // Verify consecutive quaternion dot products are strictly positive (shortest-arc forward SLERP)
    for (let i = 0; i < 4; i++) {
      const qA = new THREE.Quaternion().fromArray(track.values, i * 4);
      const qB = new THREE.Quaternion().fromArray(track.values, (i + 1) * 4);
      assert.ok(Math.abs(qA.length() - 1) < 1e-5);
      assert.ok(qA.dot(qB) > 0.7, `Consecutive keyframes ${i}->${i + 1} must stay in positive hemisphere`);
    }
  }

  // Drive rig via THREE.AnimationMixer at t = 0.5s (quarter turn = +90° forward)
  const mixer = new THREE.AnimationMixer(rig.root);
  const action = mixer.clipAction(clip);
  action.play();
  mixer.update(0.5);
  rig.root.updateMatrixWorld(true);

  for (const w of rig.wheels) {
    // Local top of tire (0, 1, 0) rotated +90° around +X must point toward +Z (car forward)
    const topVec = new THREE.Vector3(0, 1, 0).applyQuaternion(w.spinGroup.quaternion);
    assert.ok(topVec.z > 0.99, `${w.root.name} must roll forward (+Z), got z=${topVec.z}`);
    assert.ok(Math.abs(topVec.y) < 0.01);
  }
});
