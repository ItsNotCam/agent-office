// Where the hurricane is. It's a quarter of the map wide and wanders all over it, and the map and the rides in 3D find it in the same place.
// `clock` is the weather's, in seconds. All is in the drawing's pixels, but `tiles`, which gives it in the tiles of the ground.
export function at(scene, clock) {
  const [l, t, r, b] = scene.bounds;
  const x = l + (r - l) * (.5 + .3 * Math.sin(clock * .045)), y = t + (b - t) * (.5 + .28 * Math.sin(clock * .031 + 1.7));
  return {x, y, wide: (r - l) / 8};  // half as wide as it is
}
// The same on the ground, where it's round: `wide` is half as wide, in tiles.
export function tiles(scene, clock) {
  const {x, y, wide} = at(scene, clock), across = (x - scene.left) / 16, down = (y - scene.top) / 8;
  return {x: (down + across) / 2, y: (down - across) / 2, wide: wide / (16 * Math.SQRT2)};
}
export const raging = now => now.kind !== 'off' && now.asked === 'storm';
