// The simple solids that buildings are made of in 3D, in sixteenths of a tile, as pixel/city.py draws them. It imports nothing, so that the biomes can use it.
// A solid is a floor of any shape that bulges everywhere, `points`, from height z up by h, or a ball.

export const ring = (n, r, turn = 0, x = 24, y = 24) => Array.from({length: n}, (_, k) => { const t = k / n * 2 * Math.PI + turn * Math.PI / 180; return [x + r * Math.cos(t), y + r * Math.sin(t)]; });
export const square = (x, y, w, d) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
export const rounded = (lo, hi, r) => [[hi - r, hi - r], [lo + r, hi - r], [lo + r, lo + r], [hi - r, lo + r]].flatMap(([x, y], k) => [0, 30, 60, 90].map(a => { const t = (k * 90 + a) * Math.PI / 180; return [x + r * Math.cos(t), y + r * Math.sin(t)]; }));
export const fan = r => [[4, 4], ...Array.from({length: 10}, (_, k) => [4 + r * Math.cos(k * Math.PI / 18), 4 + r * Math.sin(k * Math.PI / 18)])];
export const box = (x, y, z, w, d, h, front = false) => ({points: square(x, y, w, d), z, h, front}), tube = (x, y, z, r, h) => ({points: ring(12, r, 15, x, y), z, h});
// `up` is how high it is above its middle, and `dip` how far round it goes below that, as an angle: 0 makes it a dome. Its points are the ground it takes when it stands there.
export const ball = (x, y, z, r, up = r, dip = .55) => ({ball: [x, y, z, r, up, dip], z, h: up, points: ring(12, r, 15, x, y)});
export const block = (x, y, w, d, h) => [box(x, y, 0, w, d, h), box(x - .8, y - .8, h, w + 1.6, d + 1.6, 1.4)];
