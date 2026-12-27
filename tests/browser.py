"""Exercise the offline simulator in Chromium with a simulated serial port."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

APP = Path(__file__).resolve().parents[1] / "CityPilot-Studio.html"

SERIAL = """
Object.defineProperty(navigator, 'serial', {value: {
  async requestPort() {
    return {
      async open(options) {
        window.baudRate = options.baudRate;
        this.readable = new ReadableStream({
          start(controller) {
            window.sendPacket = text => controller.enqueue(new TextEncoder().encode(text));
          }
        });
      },
      async close() { window.closedPort = true; }
    };
  }
}});
"""


def run():
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.environ.get("CHROMIUM_PATH"),
            args=["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"],
        )
        page = browser.new_page(viewport={"width": 800, "height": 600})
        page.set_default_timeout(45000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script(SERIAL)
        page.goto(APP.as_uri() + "?quality=low")
        page.wait_for_function("!!window.CityPilot && document.querySelector('.loadinghide')")
        state = lambda: page.evaluate("CityPilot.getState()")
        assert state()["mode"] == "tour" and state()["buildings"] > 0
        page.keyboard.press("v")
        assert page.inner_text("#viewName") == "CITY ORBIT"
        page.keyboard.press("p")
        assert state()["paused"]
        page.evaluate("document.querySelector('#manual').click()")
        assert state()["mode"] == "manual"
        altitude = state()["position"][1]
        page.keyboard.down("e")
        page.wait_for_function("y => CityPilot.getState().position[1] > y", arg=altitude)
        page.keyboard.up("e")
        page.evaluate("document.querySelector('#mission').click()")
        page.wait_for_function("CityPilot.getState().visited === 1")
        page.evaluate("document.querySelector('#connect').click()")
        page.wait_for_function("!!window.sendPacket")
        assert page.evaluate("window.baudRate") == 115200
        page.evaluate(r"""() => {
            sendPacket('# boot\nT,0,179');
            sendPacket(',5\r\nT,0,NaN,0\n');
        }""")
        page.wait_for_function("CityPilot.getState().samples === 1")
        page.evaluate(r"""async () => {
            sendPacket('T,40,179,5\n');
            await new Promise(resolve => setTimeout(resolve, 0));
            document.querySelector('#calibrate').click();
            document.querySelector('#imuMode').click();
            sendPacket('T,80,-179,9\n');
        }""")
        page.wait_for_function("CityPilot.getState().samples === 3")
        assert state()["mode"] == "imu"
        page.wait_for_function("document.querySelector('#roll').textContent === '2.0°'")
        page.wait_for_function("document.querySelector('#serialStatus').textContent.includes('No recent')")
        page.evaluate("document.querySelector('#disconnect').click()")
        page.wait_for_function("window.closedPort && CityPilot.getState().mode === 'manual'")
        assert state()["samples"] == 0
        with page.expect_download() as event:
            page.evaluate("document.querySelector('#export').click()")
        lines = event.value.path().read_text().splitlines()
        assert lines[0] == "time_s,input,x_m,y_m,z_m,roll_deg,pitch_deg"
        assert len(lines) > 1
        # A browser without WebGL should offer an alternative instead of hanging.
        page.add_init_script("""
            const get = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function(type, ...args) {
                return type === 'webgl2' ? null : get.call(this, type, ...args);
            };
        """)
        page.goto(APP.as_uri())
        assert page.locator("main.preview").is_visible()
        assert page.get_by_text("Watch the 36-second demo", exact=False).is_visible()
        assert page.locator("#loading").count() == 0
        assert not errors, errors
        browser.close()
        print("PASS: scene, camera, pause, controls, checkpoint, USB mock, calibration, timeout, CSV, WebGL fallback")


if __name__ == "__main__":
    run()
