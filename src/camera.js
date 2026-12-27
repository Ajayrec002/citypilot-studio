import { Vector3 } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const presets = ["CHASE VIEW", "CITY ORBIT", "TOP VIEW"];

// OrbitControls only receives events from the scene. Flight input stays independent.
export function createCameraRig(camera, canvas, label) {
  const orbit = new OrbitControls(camera, canvas);
  orbit.minDistance = 4;
  orbit.maxDistance = 365;
  orbit.minPolarAngle = 0.005;
  orbit.maxPolarAngle = Math.PI / 2 - 0.02;
  orbit.screenSpacePanning = false;
  orbit.maxTargetRadius = 275;
  orbit.rotateSpeed = 0.65;
  orbit.zoomSpeed = 1.1;

  const target = orbit.target.set(20, 15, 20);
  const lastTarget = target.clone();
  const desired = new Vector3();
  const focus = new Vector3();
  const delta = new Vector3();
  let preset = 0;
  let custom = false;
  let follow = false;
  let snap = false;

  function showView() {
    label.textContent = custom ? (follow ? "CUSTOM · FOLLOW" : "CUSTOM · CITY") : presets[preset];
  }

  // A change event comes from a gesture, never from a preset animation.
  // Orbit and zoom preserve tracking. Panning leaves the camera at a city location.
  orbit.addEventListener("change", () => {
    if (!custom) follow = preset !== 1;
    if (target.distanceToSquared(lastTarget) > 1e-10) follow = false;
    custom = true;
    snap = false;
    lastTarget.copy(target);
    showView();
  });
  orbit.addEventListener("start", () => canvas.classList.add("moving"));
  orbit.addEventListener("end", () => canvas.classList.remove("moving"));

  function select(index, immediate = false) {
    preset = index;
    custom = follow = false;
    snap = immediate;
    showView();
  }

  function update(dt, now, drone, heading) {
    if (custom) {
      if (follow) {
        // Translate the eye and pivot equally so motion cannot undo the user's angle or zoom.
        focus.copy(drone);
        if (preset === 0) focus.y += 0.4;
        delta.subVectors(focus, target).multiplyScalar(1 - Math.exp(-5 * dt));
        target.add(delta);
        camera.position.add(delta);
      }
    } else {
      if (preset === 0) {
        desired.set(
          drone.x + Math.cos(heading) * 10.5,
          drone.y + 5,
          drone.z + Math.sin(heading) * 10.5,
        );
        focus.copy(drone);
        focus.y += 0.4;
      } else if (preset === 1) {
        const angle = now * 0.00012;
        desired.set(Math.cos(angle) * 190, 124, Math.sin(angle) * 190);
        focus.set(0, 10, 0);
      } else {
        desired.set(drone.x + 0.1, 135, drone.z + 1);
        // Keep the orbit pivot on the aircraft even when looking straight down.
        focus.copy(drone);
      }
      const speed = [4, 2, 3][preset];
      target.lerp(focus, snap ? 1 : 1 - Math.exp(-speed * dt));
      camera.position.lerp(desired, snap ? 1 : 1 - Math.exp(-4 * dt));
      snap = false;
    }
    lastTarget.copy(target);
    camera.lookAt(target);
  }

  return {
    update,
    next: () => select((preset + 1) % presets.length),
    recenter: () => select(0, true),
    getState: () => ({
      view: label.textContent,
      position: camera.position.toArray(),
      target: target.toArray(),
      distance: camera.position.distanceTo(target),
    }),
  };
}
