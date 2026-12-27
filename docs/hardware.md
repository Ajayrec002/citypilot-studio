# Build the tilt controller

[Back to CityPilot](../README.md) · [Arduino sketch](../firmware/CityPilot_ESP32_IMU/CityPilot_ESP32_IMU.ino)

You need a classic ESP32-WROOM-32 DevKit, a GY-521 breakout with an MPU-6050, four jumper wires, a breadboard and a USB **data** cable.

## 1. Wire the board

Unplug USB first. Check the labels on your breakout and confirm that it supports a 3.3 V supply. This table is for the classic ESP32 DevKit. For a different board, check its pinout and adjust `SDA_PIN` and `SCL_PIN` in the sketch.

| GY-521 | ESP32 | Function |
| --- | --- | --- |
| VCC | 3V3 | Power |
| GND | GND | Common ground |
| SDA | GPIO 21 | I²C data |
| SCL | GPIO 22 | I²C clock |

The sketch probes both 0x68 and 0x69, so either address selected by AD0 works. INT is unused.

## 2. Upload once

If your ESP32 already streams the [expected packet](design.md), skip this step. Uploading replaces the sketch on the device. Keep a copy of your previous source.

1. Install Arduino IDE and the [ESP32 board package by Espressif Systems](https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html). The sketch uses the built-in Wire library.
2. Open `firmware/CityPilot_ESP32_IMU/CityPilot_ESP32_IMU.ino`. Connect USB and select your board and port. For a generic classic DevKit choose **ESP32 Dev Module**.
3. Click **Verify** and **Upload**. Open Serial Monitor at **115200 baud**. Slowly tilt the sensor. Look for changing lines like `T,1000,4.50,-7.20`. Lines beginning with # are status messages.
4. Close Serial Monitor and Serial Plotter to release the port.

With PlatformIO Core, run `pio run` from the project root to compile. Use `pio run -t upload` only when ready to replace the firmware on the connected ESP32.

## 3. Connect from the browser

The laptop running CityPilot only needs a browser and a working USB serial driver. You can flash the board on another computer.

1. Plug the programmed ESP32 into the laptop running CityPilot. Open the standalone HTML in desktop Chrome or Edge.
2. Click **Connect ESP32** and choose the board's port. Wait for **Serial samples** to increase.
3. Hold the sensor steady in your preferred neutral orientation. Click **Zero tilt** and then **Use IMU**. Tilt gently. Recalibrate after reconnecting.
4. Use **Swap axes**, **Invert roll** or **Invert pitch** under Sensor options if a direction feels wrong. Select **Inspection exercise** while data is arriving to use the controller for the checkpoints.
5. Choose **Disconnect** before switching back to the IDE.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| No COM port | In Windows Device Manager, watch which port appears when plugging in the board. Try another USB data cable and check the board's USB bridge driver. |
| Port busy, even without Arduino IDE | Close other simulator tabs, terminal programs and serial tools. Unplug the board, reconnect and use a single browser tab. |
| Browser cannot request USB access | Use a recent desktop Chrome or Edge on HTTPS or localhost. Try the local server below. |
| Connected, zero samples | Check 115200 baud and newline endings. If the sketch prints “MPU6050 not found”, disconnect power and check SDA, SCL, power and ground. |
| Unexpected movement | Keep the board still while zeroing. Linear acceleration can temporarily distort the gravity estimate. |
| Slow display | Select Eco and close other GPU-heavy tabs. Make sure WebGL 2 is available. |

For a Windows local server, open PowerShell **inside the extracted project** and run the command below. On Linux or macOS use `python3` in place of `py`.

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

Visit [localhost](http://127.0.0.1:8000/CityPilot-Studio.html). Stop the server with Ctrl+C.
