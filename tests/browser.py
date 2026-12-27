"""Exercise the offline simulator in Chromium with a simulated serial port."""
import math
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


def check_camera(page, state):
    """Use real pointer input, including while the simulation is paused."""
    canvas = page.locator("#city")
    rect = canvas.bounding_box()
    x, y = rect["x"] + rect["width"] / 2, rect["y"] + rect["height"] / 2

    def drag(button, dx, dy):
        page.mouse.move(x, y)
        page.mouse.down(button=button)
        page.mouse.move(x + dx, y + dy, steps=3)
        page.mouse.up(button=button)

    page.keyboard.press("p")
    before = state()
    assert before["paused"]
    drag("left", 90, 32)
    rotated = state()
    assert rotated["camera"]["view"] == "CUSTOM · FOLLOW"
    assert math.dist(before["camera"]["position"], rotated["camera"]["position"]) > 1
    assert rotated["position"] == before["position"]
    page.mouse.wheel(0, -240)
    page.wait_for_function("r => CityPilot.getState().camera.distance < r", arg=rotated["camera"]["distance"])
    assert page.evaluate("window.scrollY") == 0
    pivot = state()["camera"]["target"]
    drag("right", -65, 22)
    pinned = state()
    assert pinned["camera"]["view"] == "CUSTOM · CITY"
    assert math.dist(pivot, pinned["camera"]["target"]) > 0.1
    assert pinned["position"] == before["position"] and pinned["paused"]

    page.keyboard.press("p")
    page.wait_for_function("p => CityPilot.getState().position[0] !== p", arg=pinned["position"][0])
    assert state()["camera"] == pinned["camera"]
    page.keyboard.press("f")
    assert state()["camera"]["view"] == "CHASE VIEW"
    assert state()["mode"] == "tour"
    page.mouse.move(x, y)
    page.mouse.wheel(0, 160)
    page.wait_for_function("CityPilot.getState().camera.view === 'CUSTOM · FOLLOW'")
    follow = state()
    page.wait_for_function("p => CityPilot.getState().position[0] !== p", arg=follow["position"][0])
    moved = state()
    assert moved["camera"]["target"] != follow["camera"]["target"]
    assert math.isclose(moved["camera"]["distance"], follow["camera"]["distance"])
    page.mouse.dblclick(x, y)
    assert state()["camera"]["view"] == "CHASE VIEW"
    assert not page.evaluate("document.getElementById('city').classList.contains('moving')")


def check_toolbar(page):
    """The original buttons must fit below the canvas without scrolling."""
    expected = ["tour", "manual", "mission", "camera", "pause", "reset", "cinematic", "fullscreen"]
    for width, height in [(1366, 768), (1024, 600), (390, 740), (320, 568), (800, 600)]:
        page.set_viewport_size({"width": width, "height": height})
        assert page.evaluate("""() => {
            const stage = document.querySelector('#stage');
            const bar = document.querySelector('.toolbar');
            if (stage.nextElementSibling !== bar) return [];
            return [...bar.querySelectorAll('button')].filter(button => {
                const r = button.getBoundingClientRect();
                return r.top >= stage.getBoundingClientRect().bottom && r.bottom <= innerHeight &&
                    document.elementFromPoint(r.x + r.width/2, r.y + r.height/2) === button;
            }).map(button => button.id);
        }""") == expected, (width, height)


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
        check_toolbar(page)
        check_camera(page, state)
        page.locator("#camera").click()
        assert page.inner_text("#viewName") == "CITY ORBIT"
        page.keyboard.press("v")
        assert page.inner_text("#viewName") == "TOP VIEW"
        page.locator("#pause").click()
        assert state()["paused"]
        page.locator("#manual").click()
        assert state()["mode"] == "manual"
        altitude = state()["position"][1]
        page.keyboard.down("e")
        page.wait_for_function("y => CityPilot.getState().position[1] > y", arg=altitude)
        page.keyboard.up("e")
        page.locator("#mission").click()
        page.wait_for_function("CityPilot.getState().visited === 1")
        page.locator("#city").dblclick()
        assert state()["camera"]["view"] == "CHASE VIEW"
        assert state()["visited"] == 1 and state()["mode"] == "manual"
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
        page.mouse.move(350, 245)
        page.mouse.down()
        page.mouse.move(410, 270)
        page.mouse.up()
        assert state()["camera"]["view"] == "CUSTOM · FOLLOW"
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
        print("PASS: toolbar layout, scene, orbit, pan, zoom, follow, recenter, presets, pause, controls, checkpoint, USB mock, calibration, timeout, CSV, WebGL fallback")


if __name__ == "__main__":
    run()
