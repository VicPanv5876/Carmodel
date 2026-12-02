import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAckermannSteering, evaluateTurnSignalPulse, MAX_STEER_DEG } from './steeringMath';

test('Ackermann steering returns zero angles when centered', () => {
  const res = computeAckermannSteering(0);
  assert.equal(res.frontLeftRad, 0);
  assert.equal(res.frontRightRad, 0);
  assert.equal(res.steeringWheelRad, 0);
});

test('Left turn rotates front wheels positively (+Y) with larger inner left angle', () => {
  const res = computeAckermannSteering(-24);
  assert.ok(res.frontLeftRad > 0, 'Left turn must rotate front-left positively around +Y');
  assert.ok(res.frontRightRad > 0, 'Left turn must rotate front-right positively around +Y');
  assert.ok(
    res.frontLeftRad > res.frontRightRad + 0.04,
    'Inner left wheel must steer sharper than outer right wheel (Ackermann)',
  );
  assert.ok(res.frontLeftRad <= (32.1 * Math.PI) / 180, 'Inner lock must stay within wheel-arch clearance');
});

test('Right turn mirrors left turn symmetrically with larger inner right angle', () => {
  const left = computeAckermannSteering(-22);
  const right = computeAckermannSteering(22);
  assert.ok(right.frontRightRad < 0 && right.frontLeftRad < 0);
  assert.ok(Math.abs(right.frontRightRad + left.frontLeftRad) < 1e-6);
  assert.ok(Math.abs(right.frontLeftRad + left.frontRightRad) < 1e-6);
  assert.ok(Math.abs(right.steeringWheelRad + left.steeringWheelRad) < 1e-6);
});

test('Steering input clamps safely beyond MAX_STEER_DEG', () => {
  const atMax = computeAckermannSteering(MAX_STEER_DEG);
  const overMax = computeAckermannSteering(90);
  assert.equal(overMax.frontLeftRad, atMax.frontLeftRad);
  assert.equal(overMax.frontRightRad, atMax.frontRightRad);
});

test('Turn signal flash pulse starts lit near t=0.05s and goes dark in off-phase', () => {
  assert.equal(evaluateTurnSignalPulse(0.1), 1.0);
  assert.equal(evaluateTurnSignalPulse(0.55), 0.0);
  assert.equal(evaluateTurnSignalPulse(0.82), 1.0);
});
