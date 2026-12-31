// Dice that always fall the same way for the same name, and the ways between tiles and pixels. It needs nothing else, so a worker can use it too.
export const hash = s => [...String(s)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(), 16777619) >>> 0, 2166136261) / 2 ** 32;
export const dice = s => hash(`${s} rolled`);  // `hash` barely differs between names that differ only at the end, so they get a longer one

export const toTile = (sx, sy) => [(sy / 8 + sx / 16) / 2, (sy / 8 - sx / 16) / 2], toPx = (x, y) => [(x - y) * 16, (x + y) * 8];
export const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
