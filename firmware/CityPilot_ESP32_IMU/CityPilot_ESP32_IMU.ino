// CityPilot Skyline - handheld ESP32 + GY-521 (MPU6050) tilt input.
// USB serial telemetry for the browser simulation ONLY.
// No motors, ESCs, or physical flight commands.
#include <Arduino.h>
#include <Wire.h>
#include <math.h>

constexpr int SDA_PIN = 21;  // Classic ESP32-WROOM-32 development board
constexpr int SCL_PIN = 22;
constexpr float DEG = 57.2957795131f;
uint8_t mpu = 0;
bool filtered = false;
float roll = 0, pitch = 0;

bool readRegs(uint8_t address, uint8_t reg, uint8_t *out, size_t n) {
  Wire.beginTransmission(address);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(address, n, true) != n) return false;
  for (size_t i = 0; i < n; ++i) out[i] = (uint8_t)Wire.read();
  return true;
}

bool writeReg(uint8_t address, uint8_t reg, uint8_t value) {
  Wire.beginTransmission(address);
  Wire.write(reg);
  Wire.write(value);
  return Wire.endTransmission() == 0;
}

bool startSensor() {
  const uint8_t addresses[] = {0x68, 0x69};
  for (uint8_t address : addresses) {
    uint8_t id = 0;
    if (readRegs(address, 0x75, &id, 1) && id == 0x68 &&
        writeReg(address, 0x6B, 0x00)) { // wake MPU6050
      delay(100);
      if (!writeReg(address, 0x1C, 0x00)) continue; // +/-2g
      mpu = address;
      filtered = false;
      return true;
    }
  }
  mpu = 0;
  return false;
}

int16_t signedWord(const uint8_t *p) {
  return (int16_t)((uint16_t(p[0]) << 8) | p[1]);
}

void setup() {
  Serial.begin(115200);
  Wire.begin(SDA_PIN, SCL_PIN);
  Wire.setClock(100000);
  delay(200);
  Serial.println("# CityPilot handheld sensor telemetry");
}

void loop() {
  if (!mpu && !startSensor()) {
    Serial.println("# MPU6050 not found. Check power, SDA and SCL.");
    delay(1000);
    return;
  }

  uint8_t data[6];
  if (!readRegs(mpu, 0x3B, data, sizeof(data))) {
    mpu = 0;
    filtered = false;
    delay(100);
    return;
  }

  float x = signedWord(data), y = signedWord(data + 2), z = signedWord(data + 4);
  // Gravity-based tilt for slow handheld movement; not an attitude controller.
  if (x*x + y*y + z*z < 100.0f) {
    delay(40);
    return;
  }
  float r = atan2f(y, z) * DEG;
  float p = atan2f(-x, sqrtf(y*y + z*z)) * DEG;
  if (!filtered) {
    roll = r;
    pitch = p;
    filtered = true;
  } else {
    // Shortest-angle smoothing, so crossing +/-180 does not abruptly jump.
    float delta = r - roll;
    if (delta > 180.0f) delta -= 360.0f;
    if (delta < -180.0f) delta += 360.0f;
    roll += 0.30f * delta;
    if (roll > 180.0f) roll -= 360.0f;
    if (roll < -180.0f) roll += 360.0f;
    pitch += 0.30f * (p - pitch);
  }
  // Browser expects: T,milliseconds,roll_degrees,pitch_degrees
  Serial.print("T,");
  Serial.print(millis());
  Serial.print(',');
  Serial.print(roll, 2);
  Serial.print(',');
  Serial.println(pitch, 2);
  delay(40);
}
