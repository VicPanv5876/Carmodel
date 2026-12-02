import { CAR_DIMS } from './sportbackProfile';

export interface AckermannAnglesRad {
  /** Vehicle left front wheel (+X) Y-rotation in radians (+Y turns left). */
  frontLeftRad: number;
  /** Vehicle right front wheel (-X) Y-rotation in radians (+Y turns left). */
  frontRightRad: number;
  /** Interior steering wheel spin angle in radians. */
  steeringWheelRad: number;
}

export const MAX_STEER_DEG = 28;

/**
 * Computes physically accurate Ackermann front-axle steering angles (in radians)
 * from a user steering command in degrees:
 *   negative (< 0) = steer LEFT  (+Y rotation in Three.js +Z-forward / +X-left coords)
 *   positive (> 0) = steer RIGHT (-Y rotation)
 */
export function computeAckermannSteering(steerDeg: number): AckermannAnglesRad {
  const clampedDeg = Math.max(-MAX_STEER_DEG, Math.min(MAX_STEER_DEG, steerDeg));
  if (Math.abs(clampedDeg) < 0.05) {
    return { frontLeftRad: 0, frontRightRad: 0, steeringWheelRad: 0 };
  }

  const wheelbase = CAR_DIMS.zFrontAxle - CAR_DIMS.zRearAxle; // 2.92 m
  const trackWidth = CAR_DIMS.wheelTrackHalf * 2; // 1.67 m

  const absRad = (Math.abs(clampedDeg) * Math.PI) / 180;
  const turnRadius = wheelbase / Math.tan(absRad);
  const innerRad = Math.min((32 * Math.PI) / 180, Math.atan(wheelbase / Math.max(0.5, turnRadius - trackWidth * 0.5)));
  const outerRad = Math.atan(wheelbase / (turnRadius + trackWidth * 0.5));

  if (clampedDeg < 0) {
    // Turning LEFT: left wheel (+X) is inner, right wheel (-X) is outer; both rotate +Y
    return {
      frontLeftRad: innerRad,
      frontRightRad: outerRad,
      steeringWheelRad: -absRad * 11.5,
    };
  }

  // Turning RIGHT: right wheel (-X) is inner, left wheel (+X) is outer; both rotate -Y
  return {
    frontLeftRad: -outerRad,
    frontRightRad: -innerRad,
    steeringWheelRad: absRad * 11.5,
  };
}

/**
 * Evaluates crisp automotive LED turn-signal flash intensity (0..1) for elapsed time in seconds.
 * Starts immediately lit at t = 0 so UI toggle gives instant visual confirmation.
 */
export function evaluateTurnSignalPulse(elapsedSeconds: number): number {
  const cycleSec = 0.72; // ~83 flashes/min (standard ECE/SAE automotive flash rate)
  const phase = ((elapsedSeconds % cycleSec) + cycleSec) % cycleSec;
  const duty = cycleSec * 0.54;
  if (phase < 0.04) return phase / 0.04;
  if (phase < duty - 0.06) return 1.0;
  if (phase < duty) return Math.max(0, (duty - phase) / 0.06);
  return 0.0;
}
