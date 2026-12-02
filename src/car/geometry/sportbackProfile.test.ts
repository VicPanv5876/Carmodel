import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAR_DIMS,
  beltYAt,
  bodyHalfWidthAt,
  buildLongitudinalStations,
  roofCenterYAt,
  roofHalfWidthAt,
  sampleLowerBodySection,
  sillYAt,
  wheelArchCutoutY,
} from './sportbackProfile';

test('Widebody Sportback dimensions match authentic coupe proportions', () => {
  const length = CAR_DIMS.zFront - CAR_DIMS.zRear;
  const wheelbase = CAR_DIMS.zFrontAxle - CAR_DIMS.zRearAxle;
  assert.ok(length > 4.9 && length < 5.1, `Expected length ~5.0m, got ${length}`);
  assert.ok(wheelbase > 2.85 && wheelbase < 3.0, `Expected wheelbase ~2.92m, got ${wheelbase}`);
  assert.ok(CAR_DIMS.archRadius > CAR_DIMS.wheelRadius + 0.03, 'Wheel arch must clear tire radius');
});

test('Widebody haunches flare wider than center door waist and cabin roof', () => {
  const doorWidth = bodyHalfWidthAt(0.0);
  const frontFenderWidth = bodyHalfWidthAt(CAR_DIMS.zFrontAxle);
  const rearHaunchWidth = bodyHalfWidthAt(CAR_DIMS.zRearAxle);
  const roofWidth = roofHalfWidthAt(0.0);

  assert.ok(frontFenderWidth > doorWidth + 0.04, 'Front RS fenders must flare wider than doors');
  assert.ok(rearHaunchWidth > doorWidth + 0.05, 'Rear RS haunches must flare wider than doors');
  assert.ok(roofWidth < doorWidth - 0.2, 'Greenhouse must tumblehome inward for coupe stance');
});

test('Fastback roofline peaks near center and flows down cleanly to rear deck', () => {
  const peak = roofCenterYAt(-0.10);
  const cPillar = roofCenterYAt(-1.42);
  const rearDeck = roofCenterYAt(-2.14);
  const cowl = roofCenterYAt(1.08);

  assert.ok(peak > 1.38 && peak < 1.45, `Expected low coupe height ~1.415m, got ${peak}`);
  assert.ok(peak > cPillar && cPillar > rearDeck, 'Fastback must sweep continuously downward');
  assert.ok(cowl < peak - 0.4, 'Windshield must rake down cleanly to cowl');
});

test('Wheel arch cutouts clear tires at both front and rear axles and stay null mid-door', () => {
  const frontApex = wheelArchCutoutY(CAR_DIMS.zFrontAxle);
  const rearApex = wheelArchCutoutY(CAR_DIMS.zRearAxle);
  const midDoor = wheelArchCutoutY(0.0);

  assert.ok(frontApex !== null && frontApex.axle === 'front');
  assert.ok(rearApex !== null && rearApex.axle === 'rear');
  assert.equal(midDoor, null);

  const tireTop = CAR_DIMS.wheelRadius * 2;
  assert.ok(frontApex.y > tireTop + 0.03, 'Front arch apex must clear tire top');
  assert.ok(rearApex.y > tireTop + 0.03, 'Rear arch apex must clear tire top');
});

test('Longitudinal stations are strictly increasing and cover nose to tail', () => {
  const stations = buildLongitudinalStations();
  assert.ok(stations.length >= 65, `Expected dense loft stations, got ${stations.length}`);
  assert.equal(stations[0], CAR_DIMS.zRear);
  assert.equal(stations[stations.length - 1], CAR_DIMS.zFront);

  for (let i = 1; i < stations.length; i++) {
    assert.ok(stations[i] > stations[i - 1], `Stations must strictly increase at index ${i}`);
  }
});

test('Lower body cross-sections produce 11 finite points with outward flank orientation', () => {
  for (const z of [-2.4, -1.46, 0.0, 1.46, 2.35]) {
    const pts = sampleLowerBodySection(z);
    assert.equal(pts.length, 11);
    for (const p of pts) {
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
      assert.ok(p.x >= 0, `Right-side section x must be >= 0 at z=${z}`);
    }
    // Shoulder point (index 5) must sit above sill/arch edge (index 1)
    assert.ok(pts[5].y > pts[1].y, `Shoulder must sit above lower edge at z=${z}`);
    assert.ok(beltYAt(z) > sillYAt(z), `Beltline must stay above sill at z=${z}`);
  }
});
