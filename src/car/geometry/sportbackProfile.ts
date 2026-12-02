/**
 * Pure mathematical parametric surface definitions for a widebody
 * 5-door Sportback coupe (dimensions in meters, +Z front, +Y up).
 */

export const CAR_DIMS = {
  zRear: -2.48,
  zFront: 2.50,
  zFrontAxle: 1.46,
  zRearAxle: -1.46,
  wheelRadius: 0.36,
  tireWidth: 0.29,
  wheelTrackHalf: 0.835,
  archRadius: 0.405,
  cowlZ: 1.06,
  windshieldTopZ: 0.34,
  roofPeakZ: -0.14,
  rearGlassEndZ: -2.14,
  deckEndZ: -2.44,
} as const;

export interface ControlPoint {
  z: number;
  v: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Smooth Fritsch-Carlson monotone cubic interpolation over ascending z control points. */
export function evaluateCurve(points: readonly ControlPoint[], z: number): number {
  const n = points.length;
  if (n === 0) return 0;
  if (n === 1) return points[0].v;

  if (z <= points[0].z) return points[0].v;
  if (z >= points[n - 1].z) return points[n - 1].v;

  let i = 0;
  for (let k = 0; k < n - 1; k++) {
    if (z >= points[k].z && z <= points[k + 1].z) {
      i = k;
      break;
    }
  }

  const p0 = points[i];
  const p1 = points[i + 1];
  const span = p1.z - p0.z;
  if (span <= 1e-6) return p0.v;

  const t = (z - p0.z) / span;

  const slope = (idx: number): number => {
    const a = points[idx];
    const b = points[idx + 1];
    return (b.v - a.v) / Math.max(1e-6, b.z - a.z);
  };

  const d0 = slope(i);
  let m0 = d0;
  if (i > 0) {
    const dPrev = slope(i - 1);
    m0 = dPrev * d0 <= 0 ? 0 : (2 * dPrev * d0) / (dPrev + d0);
  }

  let m1 = d0;
  if (i < n - 2) {
    const dNext = slope(i + 1);
    m1 = d0 * dNext <= 0 ? 0 : (2 * d0 * dNext) / (d0 + dNext);
  }

  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;

  return h00 * p0.v + h10 * span * m0 + h01 * p1.v + h11 * span * m1;
}

/** Lower sill / rocker bottom Y height along Z (sculpted RS front splitter chin & rear diffuser sweep). */
const SILL_Y_CURVE: ControlPoint[] = [
  { z: -2.48, v: 0.34 },
  { z: -2.36, v: 0.23 },
  { z: -2.08, v: 0.165 },
  { z: -1.86, v: 0.155 },
  { z: -1.00, v: 0.145 },
  { z: 0.00, v: 0.140 },
  { z: 1.00, v: 0.140 },
  { z: 1.88, v: 0.145 },
  { z: 2.28, v: 0.152 },
  { z: 2.44, v: 0.175 },
  { z: 2.50, v: 0.22 },
];

/** Low-slung shoulder / beltline Y height along Z. */
const BELT_Y_CURVE: ControlPoint[] = [
  { z: -2.48, v: 0.83 },
  { z: -2.40, v: 0.915 },
  { z: -2.14, v: 0.962 },
  { z: -1.55, v: 0.978 },
  { z: -0.95, v: 0.956 },
  { z: 0.00, v: 0.928 },
  { z: 0.95, v: 0.896 },
  { z: 1.46, v: 0.868 },
  { z: 1.94, v: 0.798 },
  { z: 2.26, v: 0.70 },
  { z: 2.42, v: 0.62 },
  { z: 2.50, v: 0.555 },
];

/** Centerline height of low sculpted hood & rear ducktail decklid. */
const DECK_CENTER_Y_CURVE: ControlPoint[] = [
  { z: -2.48, v: 0.86 },
  { z: -2.38, v: 0.942 },
  { z: -2.14, v: 0.985 },
  { z: -1.60, v: 1.008 },
  { z: 0.00, v: 0.945 },
  { z: 1.06, v: 0.926 },
  { z: 1.46, v: 0.905 },
  { z: 1.92, v: 0.832 },
  { z: 2.26, v: 0.728 },
  { z: 2.43, v: 0.642 },
  { z: 2.50, v: 0.585 },
];

/** Sweeping Sportback fastback roofline center Y height (for z in [-2.36, +1.08]). */
const ROOF_CENTER_Y_CURVE: ControlPoint[] = [
  { z: -2.36, v: 0.945 },
  { z: -2.14, v: 0.985 },
  { z: -1.80, v: 1.095 },
  { z: -1.42, v: 1.215 },
  { z: -0.95, v: 1.328 },
  { z: -0.45, v: 1.392 },
  { z: -0.10, v: 1.412 },
  { z: 0.34, v: 1.382 },
  { z: 0.68, v: 1.21 },
  { z: 0.95, v: 1.022 },
  { z: 1.08, v: 0.926 },
];

/** Outer body shoulder half-width X along Z (sculpted RS widebody fenders + aggressive nose/tail plan taper). */
const BODY_HALF_WIDTH_CURVE: ControlPoint[] = [
  { z: -2.48, v: 0.73 },
  { z: -2.38, v: 0.855 },
  { z: -2.16, v: 0.935 },
  { z: -1.78, v: 0.992 },
  { z: -1.46, v: 1.012 }, // Muscular RS rear quattro blister
  { z: -1.02, v: 0.962 },
  { z: -0.45, v: 0.930 }, // Sculpted door waist
  { z: 0.25, v: 0.930 },
  { z: 0.95, v: 0.958 },
  { z: 1.46, v: 1.002 }, // Muscular RS front fender flare
  { z: 1.88, v: 0.952 },
  { z: 2.20, v: 0.875 },
  { z: 2.38, v: 0.775 },
  { z: 2.50, v: 0.645 },
];

/** Roof edge half-width X along Z (dramatic sportback cabin tumblehome). */
const ROOF_HALF_WIDTH_CURVE: ControlPoint[] = [
  { z: -2.36, v: 0.555 },
  { z: -2.14, v: 0.595 },
  { z: -1.65, v: 0.632 },
  { z: -1.10, v: 0.662 },
  { z: -0.45, v: 0.682 },
  { z: 0.10, v: 0.678 },
  { z: 0.34, v: 0.658 },
  { z: 0.72, v: 0.702 },
  { z: 1.08, v: 0.778 },
];

export function sillYAt(z: number): number {
  return evaluateCurve(SILL_Y_CURVE, z);
}

export function beltYAt(z: number): number {
  return evaluateCurve(BELT_Y_CURVE, z);
}

export function deckCenterYAt(z: number): number {
  return evaluateCurve(DECK_CENTER_Y_CURVE, z);
}

export function roofCenterYAt(z: number): number {
  return evaluateCurve(ROOF_CENTER_Y_CURVE, z);
}

export function bodyHalfWidthAt(z: number): number {
  return evaluateCurve(BODY_HALF_WIDTH_CURVE, z);
}

export function roofHalfWidthAt(z: number): number {
  return evaluateCurve(ROOF_HALF_WIDTH_CURVE, z);
}

/**
 * Computes wheel arch height at longitudinal coordinate z.
 * Returns null when z is outside both front and rear wheel-well openings.
 */
export function wheelArchCutoutY(z: number): { y: number; flare: number; axle: 'front' | 'rear' } | null {
  const { zFrontAxle, zRearAxle, wheelRadius, archRadius } = CAR_DIMS;
  const dzFront = z - zFrontAxle;
  if (Math.abs(dzFront) < archRadius) {
    const h = Math.sqrt(Math.max(0, archRadius * archRadius - dzFront * dzFront));
    const t = Math.max(0, 1 - Math.abs(dzFront) / archRadius);
    return {
      y: wheelRadius + h,
      flare: 0.026 * Math.sin(t * Math.PI * 0.5),
      axle: 'front',
    };
  }
  const dzRear = z - zRearAxle;
  if (Math.abs(dzRear) < archRadius) {
    const h = Math.sqrt(Math.max(0, archRadius * archRadius - dzRear * dzRear));
    const t = Math.max(0, 1 - Math.abs(dzRear) / archRadius);
    return {
      y: wheelRadius + h,
      flare: 0.032 * Math.sin(t * Math.PI * 0.5),
      axle: 'rear',
    };
  }
  return null;
}

/**
 * Generates sorted longitudinal Z stations with extra density around the nose,
 * tail, windshield cowl, and exact semicircular wheel arch openings.
 */
export function buildLongitudinalStations(): number[] {
  const raw: number[] = [];

  const addRange = (z0: number, z1: number, steps: number) => {
    for (let i = 0; i <= steps; i++) {
      raw.push(z0 + ((z1 - z0) * i) / steps);
    }
  };

  const addArch = (zAxle: number, r: number, angularSteps: number) => {
    for (let i = 0; i <= angularSteps; i++) {
      const theta = Math.PI - (Math.PI * i) / angularSteps;
      raw.push(zAxle + Math.cos(theta) * r);
    }
  };

  const { zRear, zFront, zRearAxle, zFrontAxle, archRadius } = CAR_DIMS;

  addRange(zRear, zRear + 0.14, 6);
  addRange(zRear + 0.14, zRearAxle - archRadius - 0.015, 8);
  addArch(zRearAxle, archRadius, 22);
  addRange(zRearAxle + archRadius + 0.015, zFrontAxle - archRadius - 0.015, 26);
  addArch(zFrontAxle, archRadius, 22);
  addRange(zFrontAxle + archRadius + 0.015, zFront - 0.16, 8);
  addRange(zFront - 0.16, zFront, 7);

  raw.sort((a, b) => a - b);

  const stations: number[] = [];
  for (const z of raw) {
    if (stations.length === 0 || z - stations[stations.length - 1] > 0.004) {
      stations.push(Number(z.toFixed(5)));
    }
  }
  return stations;
}

export interface CrossSectionSample {
  x: number;
  y: number;
  z: number;
}

/**
 * Computes the right-side (x >= 0) lower-body cross-section with a sculpted
 * flank undercut, crisp shoulder crease, widebody fender blisters, and subtle
 * nose/tail forward rake.
 */
export function sampleLowerBodySection(z: number): CrossSectionSample[] {
  const baseSillY = sillYAt(z);
  const beltY = beltYAt(z);
  const centerY = deckCenterYAt(z);
  const halfW = bodyHalfWidthAt(z);
  const arch = wheelArchCutoutY(z);

  const bottomY = arch ? Math.max(baseSillY, arch.y) : baseSillY;
  const flare = arch ? arch.flare : 0;

  // Smooth C1 arch-lip blend (0 at arch edge -> 1 at arch apex) eliminates vertical shading seams!
  let archBlend = 0;
  if (arch) {
    const axleZ = arch.axle === 'front' ? CAR_DIMS.zFrontAxle : CAR_DIMS.zRearAxle;
    const tArch = Math.max(0, 1 - Math.abs(z - axleZ) / CAR_DIMS.archRadius);
    archBlend = smoothstep(0, 0.35, tArch);
  }

  // Smooth C1 door waist weight eliminates vertical shading creases near the wheel arches
  const doorWeight =
    smoothstep(CAR_DIMS.zRearAxle + CAR_DIMS.archRadius - 0.02, CAR_DIMS.zRearAxle + CAR_DIMS.archRadius + 0.34, z) *
    (1 - smoothstep(CAR_DIMS.zFrontAxle - CAR_DIMS.archRadius - 0.34, CAR_DIMS.zFrontAxle - CAR_DIMS.archRadius + 0.02, z));

  const sillTuck = (0.026 + doorWeight * 0.036) * (1 - archBlend * 0.85);
  const midRecess = doorWeight * 0.030; // Smooth concave lower door sculpture

  const fullSpanY = Math.max(0.08, beltY - baseSillY);
  const outerMaxX = halfW + flare;

  // Subtle shark-nose forward slant at the very front & dynamic rear undercut at the tail
  const noseBlend = smoothstep(2.22, CAR_DIMS.zFront, z);
  const tailBlend = 1 - smoothstep(CAR_DIMS.zRear, -2.22, z);

  const zAtHeight = (vFrac: number): number => {
    const noseRake = noseBlend * (vFrac - 0.45) * 0.048;
    const tailRake = tailBlend * -(vFrac - 0.35) * 0.068;
    return z + noseRake + tailRake;
  };

  // Keep upper flank character lines at continuous full-body Y heights so no vertical kink occurs at arch edges
  const p0x = Math.max(0.18, outerMaxX - sillTuck - 0.072);
  const p0y = bottomY - 0.008;

  const p1x = outerMaxX - sillTuck;
  const p1y = bottomY;

  const p2x = outerMaxX - sillTuck * 0.25 + 0.006;
  const p2y = Math.max(bottomY + 0.022, baseSillY + fullSpanY * 0.24);

  const p3x = outerMaxX - midRecess;
  const p3y = Math.max(p2y + 0.026, baseSillY + fullSpanY * 0.52);

  // Muscular upper flank swelling into the shoulder character line
  const p4x = outerMaxX + 0.012;
  const p4y = Math.max(p3y + 0.026, baseSillY + fullSpanY * 0.80);

  // Crisp tornado shoulder crease highlight line
  const p5x = outerMaxX - 0.010;
  const p5y = Math.max(p4y + 0.016, beltY - 0.008);

  // Upper fender / haunch shelf rounding inward
  const p6x = halfW - 0.072;
  const p6y = beltY + 0.015;

  const cabinBlend =
    smoothstep(CAR_DIMS.rearGlassEndZ - 0.08, CAR_DIMS.rearGlassEndZ + 0.06, z) *
    (1 - smoothstep(CAR_DIMS.cowlZ - 0.06, CAR_DIMS.cowlZ + 0.08, z));

  // Subtle smooth hood crown (no exaggerated ridge protrusion)
  const hoodZone =
    z > CAR_DIMS.cowlZ + 0.12 && z < CAR_DIMS.zFront - 0.18
      ? Math.sin(((z - (CAR_DIMS.cowlZ + 0.12)) / (CAR_DIMS.zFront - 0.18 - (CAR_DIMS.cowlZ + 0.12))) * Math.PI)
      : 0;
  const powerDomeLift = hoodZone * 0.009;

  const ducktailLift =
    z < -2.20 && z > -2.46
      ? Math.sin(((z + 2.46) / 0.26) * Math.PI) * 0.014
      : 0;

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

  const p7x = lerp(halfW * 0.68, halfW - 0.125, cabinBlend);
  const p7y = lerp(beltY + (centerY - beltY) * 0.48 + powerDomeLift * 0.35, beltY + 0.014, cabinBlend);

  const p8x = lerp(halfW * 0.42, halfW - 0.152, cabinBlend);
  const p8y = lerp(beltY + (centerY - beltY) * 0.85 + powerDomeLift + ducktailLift, beltY - 0.012, cabinBlend);

  const p9x = lerp(halfW * 0.18, halfW - 0.172, cabinBlend);
  const p9y = lerp(centerY + powerDomeLift * 0.3 + ducktailLift, beltY - 0.032, cabinBlend);

  const p10x = lerp(0, halfW - 0.178, cabinBlend);
  const p10y = lerp(centerY + ducktailLift, beltY - 0.044, cabinBlend);

  return [
    { x: p0x, y: p0y, z: zAtHeight(0.0) },
    { x: p1x, y: p1y, z: zAtHeight(0.05) },
    { x: p2x, y: p2y, z: zAtHeight(0.22) },
    { x: p3x, y: p3y, z: zAtHeight(0.48) },
    { x: p4x, y: p4y, z: zAtHeight(0.78) },
    { x: p5x, y: p5y, z: zAtHeight(0.92) },
    { x: p6x, y: p6y, z: zAtHeight(0.98) },
    { x: p7x, y: p7y, z: zAtHeight(1.0) },
    { x: p8x, y: p8y, z: zAtHeight(1.0) },
    { x: p9x, y: p9y, z: zAtHeight(1.0) },
    { x: p10x, y: p10y, z: zAtHeight(1.0) },
  ];
}
