// The first time a course is played in a session, the shot opens down by its landmark and flies back over the run to
// the cart. The run is live the whole time: any key, tap or button cuts straight to the normal view and still counts.
const Arrival = (() => {
  const SECONDS = 2.5, CLEAR = .45;
  const seen = new Set();
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), at = new THREE.Vector3(), aim = new THREE.Vector3(), way = new THREE.Vector3();
  let time = 0, active = false, fov = 56;
  const home = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 0 };   // the normal camera behind the flight
  const keepHome = () => { home.p.copy(camera.position); home.q.copy(camera.quaternion); home.fov = camera.fov; };
  // Smootherstep: the camera leaves and arrives at rest.
  const ease = k => k * k * k * (k * (k * 6 - 15) + 10);
  // The path runs in a straight line, so one sweep says whether anything solid is in the way.
  function clear(from, to) {
    way.copy(to).sub(from);
    const reach = way.length(); way.divideScalar(reach);
    // A world query finds nothing before the run's first physics step, so ask each collider in turn.
    const ball = new RAPIER.Ball(CLEAR), still = { x: 0, y: 0, z: 0 }, upright = { x: 0, y: 0, z: 0, w: 1 };
    let hit = false;
    world.forEachCollider(collider => {
      if (hit || collider.isSensor() || riderByHandle.has(collider.handle) || collider.parent()?.handle === cartBody.handle) return;
      hit = !!collider.castShape(still, ball, from, upright, way, 0, reach, true);
    });
    // Scenery without a collider counts too.
    return !hit && sightClear(from, way, reach);
  }
  // Use a scouting view that already faces down the course, so the camera only ever travels backwards.
  function opening() {
    const views = Scout.views(activeCourse.id) ?? [];
    for (const [from, to] of [...views].reverse()) {
      if (to[2] - from[2] < 1.5 || from[2] - camera.position.z < 6) continue;
      if (clear(eye.fromArray(from), camera.position)) { look.fromArray(to); return true; }
    }
    return false;
  }
  function play() {
    active = false;
    const id = activeCourse.id;
    if (seen.has(id)) return;
    seen.add(id);
    if (settings.motion || G.state !== 'aim' || Tutorial.active || Dispatch.active || DoubleTake.active || Dressing.view() || !opening()) return;
    active = true; time = 0; fov = camera.aspect < .85 ? 72 : 56;
    keepHome();
    if (!$('pop').classList.contains('show')) HUD.pop(activeCourse.name.toUpperCase());
  }
  // Put the normal camera back at once: the stick turns the view from wherever the camera is.
  function skip() {
    if (!active) return;
    active = false; $('pop').classList.remove('show');
    camera.position.copy(home.p); camera.quaternion.copy(home.q); camera.fov = home.fov;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  // Called once the normal camera is in place. Returns what the shot looks at while it is flying.
  function view(dt, target) {
    if (!active) return target;
    const leaving = !time;
    time += dt;
    if (time >= SECONDS || G.state !== 'aim' || G.charging || settings.motion || G.cam.manualView || Dressing.view()) { active = false; return target; }
    keepHome();
    // A skip cuts to the cart in the middle of a launch, so have everything around it ready before leaving,
    // the aiming arrow included.
    if (leaving) Warm.view();
    const k = ease(time / SECONDS);
    camera.position.lerpVectors(eye, at.copy(camera.position), k);
    aim.lerpVectors(look, target, k);
    camera.fov = lerp(fov, camera.fov, k); camera.updateProjectionMatrix();
    camera.lookAt(aim); camera.updateMatrixWorld();
    return aim;
  }
  for (const type of ['pointerdown', 'wheel']) addEventListener(type, skip, { capture: true, passive: true });
  addEventListener('keydown', e => { if (!e.repeat) skip(); }, true);
  return { play, skip, view, get active() { return active; } };
})();
