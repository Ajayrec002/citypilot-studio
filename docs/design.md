# From tilt to a virtual flight path

[Back to CityPilot](../README.md) · [Hardware setup](hardware.md)

## Signal path

```mermaid
flowchart TD
  A["MPU-6050 accelerometer"] -->|I²C| B["ESP32 tilt estimate and smoothing"]
  B -->|USB serial| C["Browser packet validation"]
  C --> D["Neutral pose and axis correction"]
  D --> E["Virtual movement"]
  F["Keyboard or touch"] --> E
  E --> G["Three.js scene and minimap"]
  E --> H["Simulated flight CSV"]
```

The [sketch](../firmware/CityPilot_ESP32_IMU/CityPilot_ESP32_IMU.ino) reads six bytes starting at register 0x3B. It converts each pair into a signed acceleration sample. With the board relatively still, gravity gives a reference for tilt.

```text
roll  = atan2(ay, az) × 180/π
pitch = atan2(-ax, sqrt(ay² + az²)) × 180/π
```

The first sample initializes the filter. On later samples each angle moves 30% of the way toward the new estimate. Roll follows the shorter arc across ±180°. A 40 ms delay follows each transmitted line, so the actual update rate depends on I²C and serial overhead.

## USB data contract

Use 115200 baud and terminate each line with LF or CRLF. Other boards can use this format too.

```text
T,1000,4.50,-7.20
T,1042,4.62,-7.14
```

| Field | Meaning |
| --- | --- |
| T | Telemetry marker |
| 1000 | Elapsed device time in milliseconds |
| 4.50 | Roll in degrees |
| -7.20 | Pitch in degrees |

The [parser](../src/telemetry.js) ignores boot text, incomplete records, empty fields, non-finite values, invalid timestamps and angles outside ±360°. The browser uses its own receipt time for the one-second timeout. A device clock reset therefore cannot extend the lifetime of an old packet.

## What moves

Zero tilt captures the current roll and pitch. The browser subtracts that reference before optional swap and inversion. The 2° dead zone affects horizontal travel. The visible model can still bank slightly inside it. Full horizontal input corresponds to 12 simulated m/s, limited across both axes. E and Q control height from 6 to 85 simulated metres.

The [scene](../src/main.js) uses a seeded layout, instanced geometry, generated textures and three camera views. The tour follows a closed spline. Free flight uses smoothed velocities and building bounds. The inspection exercise marks a location when horizontal distance is under 5 scene units and altitude is within 7 units of 12. Park plaza starts within that range.

## Reading the CSV

`time_s,input,x_m,y_m,z_m,roll_deg,pitch_deg`

The CSV stores up to 36,000 samples of the virtual model. Y is altitude. Roll and pitch are smoothed display angles. They can differ from the incoming IMU values. To compare runs, select Reset before each one and export before resetting again. Clear trail hides the historical path without clearing the log.

No serial data is uploaded by the app. The standalone file embeds Three.js, and the browser creates the CSV locally.

## Reproduced checks

| Check | Result |
| --- | --- |
| Build from the lockfile | Node.js 24, npm and esbuild produced a standalone HTML file |
| Sensor math and validation | Five Node tests passed, including angle wrap and packet expiry |
| Browser integration | Chromium with software WebGL and mock Web Serial passed the [browser check](../tests/browser.py) |
| Controller build | PlatformIO compiled the unmodified sketch for esp32dev with Arduino-ESP32 2.0.17 |

These checks cover the build and simulator. Use the [hardware guide](hardware.md) to test an actual sensor. The [demo video](https://www.linkedin.com/feed/update/urn:li:activity:7542867831558852608/) shows the original hardware setup.
