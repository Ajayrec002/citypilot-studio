# CityPilot Studio

**Tilt a sensor in your hand to steer a virtual quadcopter through a 3D city.** CityPilot connects an ESP32 and MPU-6050 to a browser over USB. You can also explore the whole city with a keyboard or touch controls.

[**Launch the simulator**](https://ajayrec002.github.io/citypilot-studio/) · [**Watch the 36-second demo**](https://www.linkedin.com/feed/update/urn:li:activity:7542867831558852608/) · [**Download the complete project**](https://github.com/Ajayrec002/citypilot-studio/archive/refs/heads/main.zip) · [**Build the controller**](docs/hardware.md)

[![Orange quadcopter in chase view above the tree-lined streets of Harbourview](docs/images/harbourview.jpg)](https://ajayrec002.github.io/citypilot-studio/)

## Fly your first route

1. [Launch CityPilot](https://ajayrec002.github.io/citypilot-studio/) in a WebGL 2 browser. For offline use, extract the ZIP and open **CityPilot-Studio.html**. The bundled file works offline without Node.js or a board.
2. Select **Inspection exercise**. Park plaza is at the starting position. Press **V** twice for a top-down view, then follow the amber rings to Canal promenade and Green square.
3. Keep your altitude near 12 m at each checkpoint. If a building blocks the route, climb above it and descend near the next ring. Select **Export CSV** to inspect your simulated path.

| Control | Action |
| --- | --- |
| W A S D or arrows | Move horizontally |
| E / Q | Climb / descend |
| Space | Brake while held |
| V | Cycle chase, orbit and top views |
| P | Pause or resume |
| C / Esc | Toggle or exit cinematic view |

Prefer a guided look? Choose **Cinematic tour** and switch between golden hour, daylight and blue hour. Use **Eco** under Rendering studio on slower laptops.

## Choose your view

Drag directly on the city to look around. The camera works while paused and during keyboard, touch or IMU flight. Try pressing **P** over the park, dragging to a side view and scrolling out to frame the skyline. Press **P** again to continue flying.

| Gesture | Camera action |
| --- | --- |
| Left-drag or drag one finger | Orbit horizontally and tilt up or down |
| Mouse wheel or pinch | Zoom in or out |
| Right-drag, Shift + left-drag or two-finger drag | Pan across the city and stay at that location |
| Double-click the city or press **F** | Return to chase view without changing the flight or clearing progress |
| **V** or **Camera** | Switch between the three original camera presets |

**Custom · Follow** keeps your chosen angle and distance as the drone moves. **Custom · City** holds the view over a location after you pan or adjust the city orbit. If you lose sight of the drone, press **F**.

## Turn the board into a controller

[![An ESP32 connected to the breadboard-mounted MPU-6050 beside the laptop running CityPilot](docs/images/controller.jpg)](docs/hardware.md)

The ESP32 reads the accelerometer over I²C, estimates tilt from gravity and smooths the angles. Each USB line carries a timestamp, roll and pitch. The browser subtracts your neutral pose, maps tilt to motion and draws the drone, minimap and trail.

- Connect with **desktop Chrome or Edge**, wait for the sample count to rise, then choose **Zero tilt → Use IMU**.
- Less than 2° of tilt produces no horizontal speed command. At 28° an axis reaches full input. Altitude remains on E and Q.
- If the stream stops for one second, horizontal input returns to neutral and the simulated drone slows down.

[Wiring, upload and COM port help](docs/hardware.md) · [Serial protocol, scene and CSV](docs/design.md)

## Build and test

Use Node.js 22 or 24 and npm for development. From the project root run the following commands.

```sh
npm ci
npm test
npm run build
```

Edit [the scene and controls](src/main.js), [camera controls](src/camera.js), [telemetry functions](src/telemetry.js) or [the interface](src/index.template.html), then rebuild the standalone HTML. The [browser test](tests/browser.py) exercises a simulated serial port. See [the contributor guide](CONTRIBUTING.md) for test commands.

## Scope and credits

CityPilot is an interactive visualization of a fictional city. The sketch estimates **accelerometer-based tilt** for slow movements. It does not fuse gyro readings or estimate yaw. The browser reads telemetry only. All positions, speeds, checkpoint visits and flight logs are simulated.

Built by **[Ajay M](https://github.com/Ajayrec002)** and **[Sivanesh G](https://www.linkedin.com/in/sivanesh-g-098a602a3/)** · Robotics and Automation, Rajalakshmi Engineering College.

The simulator uses [Three.js](https://threejs.org/) under its [MIT license](THREE-LICENSE.txt). The web package declares ISC in [package.json](package.json).

If you build a controller, [share your board, browser and what you tried](https://github.com/Ajayrec002/citypilot-studio/issues). A useful experiment is to compare how different smoothing values affect jitter and response time.
