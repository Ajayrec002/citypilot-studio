import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseTelemetry,
  relativeRoll,
  tiltInput,
  freshSample,
} from "../src/telemetry.js";

test("accepts the ESP32 packet, including CRLF and signed decimals", () => {
  assert.deepEqual(parseTelemetry("T,1000,4.50,-7.20\r\n"), {
    ms: 1000,
    roll: 4.5,
    pitch: -7.2,
  });
  assert.deepEqual(parseTelemetry("T,0,0,0"), { ms: 0, roll: 0, pitch: 0 });
});
test("ignores boot messages, truncated frames and malformed numbers", () => {
  for (const line of [
    "# MPU6050 not found",
    "R,4,0,0",
    "T,0,1",
    "T,0,1,2,3",
    "T,0,,1",
    "T,4, ,2",
    "T,0,0xff,2",
    "T,0,Infinity,2",
    "T,0,NaN,0",
    "T,-1,0,0",
    "T,0.5,2,2",
    "T,0,361,0",
    "T,1,1,-361",
  ]) {
    assert.equal(parseTelemetry(line), null, line);
  }
});
test("crossing the roll boundary keeps the turn short", () => {
  assert.equal(relativeRoll(179, -179), -2);
  assert.equal(relativeRoll(-179, 179), 2);
  assert.equal(relativeRoll(-12, -12), 0);
});
test("neutral zone prevents small tilts from producing horizontal speed", () => {
  assert.equal(tiltInput(-1.99), 0);
  assert.equal(tiltInput(2), 2 / 28);
  assert.equal(tiltInput(14), 0.5);
  assert.equal(tiltInput(-90), -1);
  assert.equal(tiltInput(32), 1);
});
test("input expires one second after local receipt", () => {
  assert.equal(freshSample(0, 100), false);
  assert.equal(freshSample(500, 1499), true);
  assert.equal(freshSample(500, 1500), false);
});
