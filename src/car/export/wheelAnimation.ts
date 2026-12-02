import * as THREE from 'three';
import type { WheelAssemblyHandle } from '../geometry/wheelsBuilder';

/**
 * Builds a Khronos glTF 2.0-compliant continuous forward-rolling AnimationClip
 * (`Wheel_Roll`) targeting all 4 coaxial wheel spin hubs (`Wheel_*_SpinGroup`).
 *
 * Uses 5 evenly spaced quaternion keyframes (0°, 90°, 180°, 270°, 360°) around
 * the local +X axle axis with strictly positive consecutive dot products so every
 * glTF 2.0 viewer (glTF-Sample-Viewer, Three.js, Babylon, Blender) interpolates
 * forward rolling smoothly in place without axis flip or vertical drift.
 */
export function buildWheelRollAnimationClip(
  wheels: readonly WheelAssemblyHandle[],
  durationSeconds = 2.0,
): THREE.AnimationClip {
  const times = [
    0,
    durationSeconds * 0.25,
    durationSeconds * 0.5,
    durationSeconds * 0.75,
    durationSeconds,
  ];

  // Positive +X rotation rolls top of tire (0, +R, 0) toward +Z (car forward)
  const angles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5, Math.PI * 2];
  const values: number[] = [];
  for (const theta of angles) {
    const half = theta * 0.5;
    // Direct half-angle quaternion (sin(theta/2), 0, 0, cos(theta/2)):
    // q0=(0,0,0,1), q1=(s45,0,0,c45), q2=(1,0,0,0), q3=(s135,0,0,-c45), q4=(0,0,0,-1)
    // Consecutive dot products are all +cos(45°) = +0.7071 > 0 -> monotonic forward SLERP.
    values.push(Math.sin(half), 0, 0, Math.cos(half));
  }

  const tracks = wheels.map(
    (w) => new THREE.QuaternionKeyframeTrack(`${w.spinGroup.name}.quaternion`, times, values),
  );

  return new THREE.AnimationClip('Wheel_Roll', durationSeconds, tracks);
}
