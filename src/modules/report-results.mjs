export function arcadeBonuses(run, lipName) {
  const b = [];
  const limbBroken = side => ['upperArm', 'forearm'].some(p => (run.parts[p + side] || 0) >= 3);
  const legBroken = side => ['thigh', 'shin'].some(p => (run.parts[p + side] || 0) >= 3);
  if (limbBroken('L') && limbBroken('R') && legBroken('L') && legBroken('R')) b.push(['Full Set', 'A break in every limb', 5000]);
  if (run.fractures >= 6) b.push(['Ragdoll Royalty', `${run.fractures} fractures`, 2500]);
  if (run.surfaces.size >= 5) b.push(['Pinball', `Hit ${run.surfaces.size} different things`, 1500]);
  if (run.firstHit === 'head') b.push(['Head First', 'Led with the face', 500]);
  if (run.surfaces.has('Handrail')) b.push(['Rail Inspector', 'Tested the handrail', 400]);
  if (run.surfaces.has('Trash can')) b.push(['Trash Talk', 'Bodied a trash can', 300]);
  if (run.surfaces.has('Cardboard box')) b.push(['Fragile', 'Handle with care', 300]);
  if (run.surfaces.has('Traffic cone')) b.push(['Cone Zone', 'Scattered the cones', 200]);
  if (run.concussion >= 3) b.push(['Seeing Stars', 'Grade 3 concussion', 800]);
  if (run.huck) b.push(['Huck It', `Perfect bail at the ${lipName}`, 750]);
  if (run.outfield) b.push([run.outfield, 'Landed outside the course', 1500]);
  if (run.airSteerSeconds >= 0.50 && run.airFlailSeconds >= 0.34 && run.fractures >= 2) b.push(['Air Mail', 'Guided a flailing landing into two fractures', 600]);
  if (run.huck && run.sideBail && run.surfaces.size >= 3) b.push(['Side Hustle', 'Side huck into three different surfaces', 500]);
  // hype already multiplied points during the run; the end bonus is smaller on top
  if (run.hype >= 0.25) b.push(run.hype >= 1 ? ['Standing Ovation', 'Maxed out the crowd', 2000] : [run.hype >= 0.6 ? 'Crowd Went Wild' : 'Crowd Pleaser', `${Math.round(run.hype * 100)}% hype`, Math.round(run.hype * 1500 / 50) * 50]);
  return b;
}

export function arcadeVerdict(total, fractures) {
  if (total >= 45000 || fractures >= 7) return ['CRITICAL', 'red'];
  if (total >= 20000 || fractures >= 3) return ['SERIOUS', 'orange'];
  if (total >= 6000) return ['STABLE', 'blue'];
  return ['TREATED &amp; RELEASED', 'green'];
}
