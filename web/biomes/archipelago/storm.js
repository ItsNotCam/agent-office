// Where the hurricane is. It's a quarter of the map wide and wanders all over it.
// `clock` is the weather's, in seconds. All is in the drawing's pixels.
export function at(scene, clock) {
  const [l, t, r, b] = scene.bounds;
  const x = l + (r - l) * (.5 + .3 * Math.sin(clock * .045)), y = t + (b - t) * (.5 + .28 * Math.sin(clock * .031 + 1.7));
  return {x, y, wide: (r - l) / 8};  // half as wide as it is
}
export const raging = now => now.kind === 'storm';
