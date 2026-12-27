// One complete ESP32 line. Boot messages and malformed packets are ignored.
export function parseTelemetry(line) {
  const fields = line.trim().split(",");
  if (fields.length !== 4 || fields[0] !== "T") return null;
  const values = fields.slice(1).map((field) => field.trim());
  if (!values.every((value) => /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value))) return null;
  const [ms, roll, pitch] = values.map(Number);
  if (!Number.isSafeInteger(ms) || ms < 0 || Math.abs(roll) > 360 || Math.abs(pitch) > 360)
    return null;
  return { ms, roll, pitch };
}

// Roll can cross the ±180° boundary while the hand only moves a few degrees.
export function relativeRoll(roll, zero) {
  return ((roll - zero + 900) % 360) - 180;
}

export function tiltInput(degrees) {
  if (Math.abs(degrees) < 2) return 0;
  return Math.max(-1, Math.min(1, degrees / 28));
}

export function freshSample(receivedAt, now) {
  return receivedAt > 0 && now - receivedAt < 1000;
}
