CityPilot Studio | Handheld tilt input
Open CityPilot_ESP32_IMU.ino with Arduino IDE. Follow ../../docs/hardware.md
for wiring, board selection, USB connection and troubleshooting.

Classic ESP32 DevKit: 3V3, GND, SDA 21, SCL 22. Check the breakout's supply
rating before connecting. Output is T,milliseconds,roll,pitch at 115200 baud.
This sketch only sends telemetry to a virtual drone simulator.
