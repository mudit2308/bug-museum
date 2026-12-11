import { test } from "node:test";
import assert from "node:assert/strict";
import * as B from "../js/bugs.js";

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ""} expected ${b} ± ${tol}, got ${a}`);

test("Ariane 5: the unprotected 16-bit conversion throws above 32,767", () => {
  assert.equal(B.toInt16(32767), 32767);
  assert.equal(B.toInt16(-1.5), -1);
  assert.throws(() => B.toInt16(32768), B.OperandError);
  assert.throws(() => B.toInt16(-40000), B.OperandError);
  assert.equal(B.toInt16Saturated(99999), 32767);
});

test("Ariane 5: the illustrative curves cross the limit only on Ariane 5, at T+36.7 s", () => {
  assert.ok(B.horizontalBias("ariane4", 40) < B.INT16_MAX);
  assert.ok(B.horizontalBias("ariane5", 36.6) < B.INT16_MAX);
  near(B.horizontalBias("ariane5", B.ARIANE5_FAIL_TIME), B.INT16_MAX, 0.5);
  assert.ok(B.horizontalBias("ariane5", 37) > B.INT16_MAX);
});

test("Patriot: 0.1 chopped to 24 bits loses about 0.000000095 s per tick", () => {
  near(B.TENTH_24BIT, 0.0999999046, 1e-10);
  near(B.ERROR_PER_TICK, 0.000000095, 0.000000001);
  assert.equal(B.binaryFraction(0.1, 12), "0.000110011001");
});

test("Patriot: the computed drift reproduces every row of the GAO table", () => {
  for (const row of B.GAO_TABLE) {
    near(B.patriotClockError(row.hours), row.error, 0.0001, `${row.hours} h error`);
    near(B.rangeGateShift(row.hours), row.shift, 1, `${row.hours} h shift`);
  }
});

test("Therac-25: a fast edit during the 8 s setup causes the overdose", () => {
  const fast = B.runTherac([{ t: 0, type: "mode", value: "X" }, { t: 3, type: "mode", value: "E" }, { t: 9, type: "beam" }]);
  assert.equal(fast.outcome, "overdose");
  assert.equal(fast.mode, "E");
  assert.equal(fast.setupMode, "X");
});

test("Therac-25: a slow edit is picked up, and an interlock blocks the bad beam", () => {
  const slow = B.runTherac([{ t: 0, type: "mode", value: "X" }, { t: 10, type: "mode", value: "E" }, { t: 19, type: "beam" }]);
  assert.equal(slow.outcome, "safe");
  const guarded = B.runTherac([{ t: 0, type: "mode", value: "X" }, { t: 3, type: "mode", value: "E" }, { t: 9, type: "beam" }], { interlock: true });
  assert.equal(guarded.outcome, "blocked");
  const early = B.runTherac([{ t: 0, type: "mode", value: "E" }, { t: 2, type: "beam" }]);
  assert.equal(early.outcome, "wait");
});

test("Mars Climate Orbiter: 1 lbf·s is 4.45 N·s, and the orbit ends at 57 km", () => {
  near(B.newtonSecondsFromPounds(1), 4.45, 0.01);
  assert.equal(B.mcoAltitude(1, false), 57);
  assert.equal(B.mcoAltitude(1, true), 226);
  assert.ok(B.mcoAltitude(0.6, false) > B.MCO.survivable);
  assert.ok(B.mcoAltitude(1, false) < B.MCO.survivable);
});

test("Knight Capital: one rogue server for 45 minutes loses about $460 million", () => {
  near(B.knightLoss(45), 460e6, 1);
});

test("left-pad: the 11 lines still work", () => {
  assert.equal(B.leftpad("5", 3, "0"), "005");
  assert.equal(B.leftpad(17, 5), "   17");
  assert.equal(B.leftpad("hello", 3), "hello");
  assert.equal(B.leftpad(1, 2, 0), "01");
});

test("Gangnam Style: one more view after 2,147,483,647 wraps negative in 32 bits", () => {
  assert.equal(B.toInt32(B.INT32_MAX), 2147483647);
  assert.equal(B.toInt32(B.INT32_MAX + 1), -2147483648);
  assert.equal(B.binary32(B.INT32_MAX), "0" + "1".repeat(31));
  assert.equal(B.binary32(-1), "1".repeat(32));
});

test("2038: the 32-bit clock ends at 03:14:07 UTC on 19 January 2038, then jumps to 1901", () => {
  assert.equal(B.Y2038.toISOString(), "2038-01-19T03:14:07.000Z");
  assert.equal(B.time32(B.INT32_MAX + 1).toISOString(), "1901-12-13T20:45:52.000Z");
});
