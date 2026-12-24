// Scout the actual course before launching. Keep the title simulation (crowd, ambience and PA)
// running underneath the dialog. Cuts keep the camera out of walls between the three shots.
const Scout = (() => {
  const shots = {
    ...Object.fromEntries(Object.entries(Roadshow.routes).map(([id,[name,title,tip,prop]])=>[id,[
      [[6,8,-6],[0,2,-12],name,'Try a straight push at 75%. Bail on orange.'],
      [[-6,7,2],[0,2,9],title,tip+'.'],
      Locations.goals[id]
        ? [[4.9,5.7,3],[0,1,id==='wedding'?8:11],Locations.goals[id][0],Locations.goals[id][3]]
        : [[7,6,10],[0,1,17],prop,'Move a prop 0.9 m for a bonus. Each additional prop pays more.'],
    ]])),
    plaza: [
      [[6, 10, 10], [0, 3.5, -4], 'The steps', 'Two flights, 24 steps. Bail at the top step for the longest flight.', 'Aim at the ✚ beacon. The top step throws your rider clear.'],
      [[-3, 5, 7], [0, 2.7, -1], 'The handrail', 'Line up with the middle rail for a hard first hit.', 'Steer clear of the center rail on the way to the mat.'],
      [[-6, 6, 5], [0, 0.8, 15], 'The plaza', 'Clear the last step to reach the bench, cans and bollards.', 'Watch the landing ring. Brace as it turns green.'],
    ],
    'loading-dock': [
      [[8, 10, 7], [0, 3.8, -5], 'Loading bay', 'Follow the lane markings to pick a landing before you launch.', 'Aim at the ✚ beacon. The dock edge throws you clear.'],
      [[-5, 6, -4], [0, 1, 4], 'The drop', 'Bail on orange to carry your speed over the edge.', 'Release in the gold band. Make small corrections in the air.'],
      [[4, 5.3, 0.5], [0, 2.65, 14], 'Freight line', 'Aim into loose cargo to start a chain of impacts.', 'Barrels and boxes can knock you off line. Brace near the mat.'],
    ],
    skatepark: [
      [[-6, 8, 8], [0, 2.8, -4], 'Roll-in', 'The bank drops away under you. Bail near the lip for airtime.', 'Carry speed through the bowl. Save the brake for corrections.'],
      [[-4, 5, -4], [1, 1, 5], 'Grind rail', 'Steer across the bowl for a shot at the rail.', 'Keep the rail off your line through the bowl.'],
      [[5, 6, 10], [1, 1, 21], 'Runout', 'A long launch takes you toward the return bank.', 'Cross the green line past the bowl. Brace for the landing.'],
    ],
    garage: [
      [[0, 11, -15], [0, 3, -1], 'Three lanes', 'Express jumps the gap. Level 4 takes you through the pillars.', 'Aim all the way right into EXIT. Push gently to start rolling.'],
      [[4, 9, 7], [0, 3, -4], 'Roof edge', 'The center kicker sends you over the parked cars.', 'Stay seated. Hold the brake down the right ramp.'],
      [[-1, 7, 6], [-5, 1, 16], 'Exit lane', 'The blue foam wall cushions a low-speed finish.', 'Cross the green line before the foam wall. No stop needed.'],
    ],
    carwash: [
      [[-6, 9, -8], [0, 3.5, -16], 'Roof chute', 'Stay between the rails to build speed down the chute.', 'Release in the gold band. The ramp throws you toward the mat.'],
      [[6, 6, 0], [0, 1.2, 12], 'Foam pit', 'A medium launch puts you in the foam. More power clears the pit.', 'Aim for the mat among the cubes. The pit alone is no guarantee.'],
      [[-1.6, 3.3, 9.5], [0, 2, 20], 'Wash tunnel', 'Reach the conveyor for a trip through the brushes.', 'If you reach the brushes, try less power on your next run.'],
    ],
    trampoline: [
      [[5.9,10,-14], [0,2,-3], 'Launch chute', 'Aim straight and bail on orange. A gold bed gives the most height.'],
      [[6,8,2], [0,0,9], 'Orbit', 'Steer between beds. Each new bed adds 450 to the payout. Five jumps per run.'],
      [[-5,5,9], [0,0,17], 'Bank shots', 'Pink and cyan send you back to center. Each jump restores air control.'],
    ],
    furniture: [
      [[5,8,-12], [0,1,2], 'Special delivery', 'Try 75% power. Bail on orange and aim for the bookcases.'],
      [[5,4.7,2], [0,1.5,9], 'Book club', 'Tip the first cabinet into the others. Four in a row earn 10,000 points.'],
      [[-4,4,14.2], [0,1,18.4], 'Power nap', 'Give it a strong push to fly over the bookcases and bounce off a mattress.'],
    ],
    barn: [
      [[7,8,-15], [0,2,-5], 'Loading ramp', 'Aim straight. Try 75% power and bail on orange for the front shelf.'],
      [[4.7,4.6,1.6], [0,1.8,8], 'Bulk deals', 'Each shelf is worth 1,200 points. Knock boxes loose for 150 each.'],
      [[-4.4,3,13], [0,1.4,18], 'Soda machine', 'Push closer to 90% to reach the back wall. Tip the machine for 1,800 points.'],
    ],
    bowling: [
      [[6,8,-14], [0,2,-5], 'Roll-in', 'Give it a strong push. Try 90% power and bail on orange.'],
      [[4,3.5,4], [0,1,11], 'Pin deck', 'Aim just off center. Every pin that tips is worth 400 points.'],
      [[-6,5,14], [0,1,9], 'Backstop', 'Watch the overhead boards. All ten pins down adds a 3,000 point strike bonus.'],
    ],
    airport: [
      [[-3.7,7.6,-14.5], [0,2.85,-1.75], 'Express belt', 'The belt adds speed. Bail on orange to clear the carousel.'],
      [[6,5.6,5.8], [0,1.85,14.5], 'Baggage claim', 'Launch softly to hit the suitcases on the carousel.'],
      [[-4.5,3.35,15.7], [0,2.1,24.5], 'Final call', 'Carry speed through the security gates to smash the glass wall.'],
    ],
    mall: [
      [[-4.4, 9, -20], [0, 3.5, -4], 'Down escalator', 'The moving steps add speed. Glass panels break on a hard hit.', 'Push gently. The moving steps give you extra speed.'],
      [[6, 5.2, 3.8], [0, 1.25, 11], 'Wishing fountain', 'A short launch reaches the water. The stone rim is much harder.', 'Steer to the mat beside the jet. Brace on the green ring.'],
      [[-4.8, 4.3, 13.8], [0, 1.6, 23], 'Food court', 'Carry speed over the fountain to scatter chairs and smash the storefront.', 'The tables are beyond the target. Ease off if you get this far.'],
    ],
    ramp: [
      [[-7.3, 8.65, 10], [0, 5.4, -2.5], 'Hospital entrance', 'Stay seated down both flights to reach the ambulance bay.', 'Hold the brake down both flights. Stay between the rails.'],
      [[5, 6, 11], [0, 1.4, 21], 'Rest landing', 'Straighten up on the flat stretch before the second descent.', 'Keep braking. Use the flat landing to straighten the chair.'],
      [[-4.25, 4.35, 26.8], [0, 2.05, 40], 'Ambulance bay', 'Bail at the foot of the ramp to fly into the bay.', 'Cross the front edge of the green box before the ambulance.'],
    ],
  };
  const dialog = $('scout'), focus = new THREE.Vector3();
  let index = 0, elapsed = 0;
  function change(delta) {
    const views = shots[activeCourse.id];
    index = (index + delta + views.length) % views.length;
    elapsed = 0;
    const [, target, name, tip, safe] = views[index];
    focus.fromArray(target);
    $('scout-count').textContent = 'Course scout  /  0' + (index + 1) + ' of 03';
    $('scout-title').textContent = activeCourse.name;
    $('scout-name').textContent = name;
    $('scout-tip').textContent = isSafety() ? safe ?? Safety.stage(activeCourse.id).goal : tip;
    [...$('scout-steps').children].forEach((el, i) => el.classList.toggle('selected', i === index));
  }
  let pausedView = null;
  function open(pause = false) {
    if (dialog.open) return;
    if (!pause && (G.state !== 'title' || Career.viewing)) return;
    if (pause && (Replay.active || DoubleTake.active)) return;
    if (pause) pausedView = {
      position: camera.position.clone(), rotation: camera.quaternion.clone(), fov: camera.fov,
      sky: sky.position.clone(), shadows: sun.target.position.clone(),
    };
    index = 0; change(0);
    $('scout-play').textContent = pause ? 'Resume' : $('startbtn').textContent;
    document.body.classList.add('scouting');
    dialog.showModal();
  }
  function close(play = false) {
    document.body.classList.remove('scouting');
    dialog.close();
    if (pausedView) {
      camera.position.copy(pausedView.position);
      camera.quaternion.copy(pausedView.rotation);
      camera.fov = pausedView.fov;
      camera.updateProjectionMatrix();
      sky.position.copy(pausedView.sky);
      placeSunShadows(pausedView.shadows);
      pausedView = null;
      composer.render(0);
      if (play) $('pause')?.open && $('pause').close();
      else $('pause')?.open && $('pm-scout')?.focus({ preventScroll: true });
      return;
    }
    if (play) begin();
    else ($('venue-change') || $('startbtn'))?.focus({ preventScroll: true });
  }
  function view(dt) {
    elapsed += dt;
    const [eye] = shots[activeCourse.id][index];
    camera.position.fromArray(eye);
    if (!settings.motion) camera.position.x += Math.sin(elapsed * 0.35) * 0.55;
    camera.lookAt(focus);
    const fov = camera.aspect < 0.85 ? 78 : 56;
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    sky.position.copy(camera.position);
    placeSunShadows(focus);
  }
  $('scout-open').onclick = () => open(false);
  $('pm-scout')?.addEventListener('click', () => open(true));
  $('scout-close').onclick = () => close();
  $('scout-play').onclick = () => close(true);
  $('scout-next').onclick = () => change(1);
  $('scout-prev').onclick = () => change(-1);
  dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
  dialog.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      e.preventDefault(); change(e.code === 'ArrowRight' ? 1 : -1);
    }
  });
  function pad(gamepad, pressed, just) {
    if (just(1)) close();
    else if (just(9)) close(true);
    else if (just(4) || just(5)) change(just(5) ? 1 : -1);
    else { UI.pad(gamepad, pressed, just); if (just(0)) UI.press(); }
  }
  return { get active() { return dialog.open; }, view, pad, views: id => shots[id] };
})();
