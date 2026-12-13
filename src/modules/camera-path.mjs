// Each key is relative to the rider, in world axes. Times are always from
// the uncut recording, even when the key was placed in a slow-motion reel.
export const limit = 12;

// The scrubber rounds to centiseconds. A marker selected with the scrubber
// should be replaceable, but two adjacent 30 fps frames must stay distinct.
export function indexAt(keys, time) {
  return keys.findIndex(k => Math.abs(k.time - time) < .008);
}

export function pin(keys, time, { yaw, pitch, fov = 52 }) {
  if (![time, yaw, pitch, fov].every(Number.isFinite)) return false;
  const index = indexAt(keys, time);
  if (index < 0 && keys.length >= limit) return false;
  const key = { time: index < 0 ? time : keys[index].time, yaw, pitch, fov };
  if (index >= 0) keys[index] = key;
  else { keys.push(key); keys.sort((a, b) => a.time - b.time); }
  return true;
}

// Absolute time makes a seek, a backwards scrub and a rendered clip match.
// Return a fresh pose so manual input can never edit the stored angles.
export function sample(keys, time, still = false) {
  if (!keys.length) return null;
  const i = keys.findIndex(k => k.time > time + 1e-8);
  if (i <= 0 || still) {
    const { yaw, pitch, fov } = keys[i < 0 ? keys.length - 1 : Math.max(0, i - 1)];
    return { yaw, pitch, fov };
  }
  const a = keys[i - 1], b = keys[i];
  const phase = Math.max(0, (time - a.time) / (b.time - a.time));
  const t = phase * phase * (3 - 2 * phase);
  const angle = b.yaw - a.yaw;
  return {
    yaw: a.yaw + t * Math.atan2(Math.sin(angle), Math.cos(angle)),
    pitch: a.pitch + t * (b.pitch - a.pitch),
    fov: a.fov + t * (b.fov - a.fov),
  };
}

// Map a raw recording time to the display timeline. A cut holds the last
// frame of the outgoing shot, so no time between the two shots is seekable.
export function displayTime(run, time) {
  if (!run.original) return time;
  const frames = run.frames;
  const i = frames.findIndex(f => f.originalTime >= time);
  if (i < 0) return null;
  const a = frames[i - 1], b = frames[i];
  if (time === b.originalTime) return b.time;
  if (!a || a.shot !== b.shot) return null;
  return a.time + (b.time - a.time) * (time - a.originalTime) / (b.originalTime - a.originalTime);
}

// Anticipate a steep landing. Ignore a gentle hop or an upward rebound
// and avoid a jump in framing when the landing predictor first locks on.
export function approach(seconds, vy, gravity) {
  if (!(seconds >= 0 && seconds < .56 && vy < -1)) return 0;
  const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const speed = -vy - gravity * seconds;
  return smooth((.56 - seconds) / .45) * smooth((speed - 7) / 6) * smooth((-vy - 1) / 4);
}
