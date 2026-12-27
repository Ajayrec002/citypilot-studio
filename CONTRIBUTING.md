# Contributing to CityPilot

For a bug report, include the browser and OS, the selected mode and quality setting, and the shortest way to reproduce the problem. For a controller issue, add the board model and a few telemetry lines. Remove personal information and device identifiers first.

## Development

1. Fork the project and create a branch for one change.
2. Run `npm ci`, then edit the files in `src/`. Keep the sketch in its matching Arduino folder.
3. Run `npm test` and `npm run build`. Commit the regenerated `CityPilot-Studio.html` alongside source changes.
4. For firmware changes run `pio run` with PlatformIO Core from the project root, or use Verify in Arduino IDE.
5. Describe the change and tests in your pull request. For visual changes, add a screenshot. Label any measurements as recorded on hardware or simulated.

## Browser check

Run these commands in a Python virtual environment with Python 3.10 or newer.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
```

The test opens the bundled page in Chromium, uses software WebGL and supplies a mock serial port. It checks the tour, mouse orbit, pan, zoom, follow, recentering, camera presets, pause, keyboard altitude, a checkpoint, split serial packets, calibration, stale input, disconnect and CSV download. You can point `CHROMIUM_PATH` at an existing Chromium executable.

## Ideas for a first contribution

- Add a captured tilt trace and plot the trade-off between smoothing and response time.
- Improve touch controls on narrow screens and test both orientations.
- Add a reproducible test for the second and third virtual checkpoints.
