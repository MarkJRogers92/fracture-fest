// Avoid supersampling a whole Retina display in Balanced. Scale the 3D
// canvas, never the HTML controls. High keeps its original quality target.
export function drawingRatio(quality, width, height, dpr) {
  const area = Math.max(1, width * height);
  if (quality === 'high') return Math.min(dpr, Math.max(1.25, Math.min(1.5, Math.sqrt(2.2e6 / area))));
  if (quality === 'stable') return Math.min(dpr, 1);
  const light = quality === 'performance';
  const cap = Math.sqrt((light ? 850000 : 1100000) / area);
  return Math.min(dpr, Math.max(light ? .72 : .8, Math.min(light ? .9 : 1, cap)));
}
