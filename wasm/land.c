// The heavy loops of charting and painting the land, for web/maker.js. Each does to the bit what the JavaScript of the same name does.
#include <wasm_simd128.h>
typedef double f64; typedef float f32; typedef int i32; typedef unsigned u32; typedef unsigned char u8;
#define API(name) __attribute__((export_name(#name)))
#define FLOOR(v) ((i32)__builtin_floor(v))
#define ROUND(v) __builtin_floor((v) + .5)
extern f64 js_exp(f64) __attribute__((import_module("env"), import_name("exp")));
extern f64 js_sin(f64) __attribute__((import_module("env"), import_name("sin")));
extern f64 js_atan2(f64, f64) __attribute__((import_module("env"), import_name("atan2")));
static inline f64 max(f64 a, f64 b) { return a > b ? a : b; }
static inline f64 min(f64 a, f64 b) { return a < b ? a : b; }
static inline f64 ease(f64 t) { f64 v = max(0, min(1, t)); return v * v * (3 - 2 * v); }
static inline f64 hypot2(f64 a, f64 b) {  // as V8 has it
  a = __builtin_fabs(a), b = __builtin_fabs(b); f64 m = max(a, b);
  if (m == 0) return 0;
  a /= m, b /= m; f64 s = a * a, t = b * b, sum = 0 + s, c = (sum - 0) - s; t -= c;
  return __builtin_sqrt(sum + t) * m;
}

// ---------- the railway ----------

typedef struct { f64 *x, *y, *r; i32 left, top, wide, deep, *first, *who; } Squares;
#define SQ(v) FLOOR((v) / 6)
static i32 squares(Squares *g, i32 n, i32 *room) {  // returns how much of `room` it took
  i32 l = 1 << 30, t = l, r = -l, b = -l; f64 *x = g->x, *y = g->y, *q = g->r;
  for (i32 k = 0; k < n; k++) { i32 a = SQ(x[k] - q[k]), c = SQ(x[k] + q[k]), d = SQ(y[k] - q[k]), e = SQ(y[k] + q[k]); if (a < l) l = a; if (c > r) r = c; if (d < t) t = d; if (e > b) b = e; }
  g->left = l, g->top = t, g->wide = r - l + 1, g->deep = b - t + 1;
  i32 cells = g->wide * g->deep, *f = g->first = room; g->who = room + cells + 2;
  __builtin_memset(f, 0, (cells + 2) * 4);
#define EACH(S) for (i32 k = 0; k < n; k++) { i32 i0 = SQ(x[k] - q[k]) - l, i1 = SQ(x[k] + q[k]) - l, j0 = SQ(y[k] - q[k]) - t, j1 = SQ(y[k] + q[k]) - t; for (i32 i = i0; i <= i1; i++) for (i32 j = j0; j <= j1; j++) { i32 s = i * g->deep + j; S; } }
  EACH(f[s + 2]++)
  for (i32 k = 2; k < cells + 2; k++) f[k] += f[k - 1];
  EACH(g->who[f[s + 1]++] = k)
  return cells + 2 + f[cells];
}
static void clear(f64 *X, f64 *Y, i32 k, const Squares *g, i32 L) {
  f64 px = X[k], py = Y[k]; i32 last = -1, i = SQ(px) - g->left, j = SQ(py) - g->top;
  if (i < 0 || j < 0 || i >= g->wide || j >= g->deep) return;
  i32 at = i * g->deep + j;
  for (i32 m = g->first[at], end = g->first[at + 1]; m < end; m++) {
    i32 n = g->who[m];
    if (n <= last) continue;
    last = n;
    if (L) { i32 gap = n * 3 - k; if (gap < 0) gap = -gap; if (gap <= 9 || L - gap <= 9) continue; }
    f64 dx = px - g->x[n], dy = py - g->y[n], d = dx * dx + dy * dy, r = g->r[n];
    if (d >= r * r) continue;
    f64 s = __builtin_sqrt(d), push = (r / (s ? s : 1) - 1) * .6;
    px += dx * push, py += dy * push, i = SQ(px) - g->left, j = SQ(py) - g->top;
    if (i < 0 || j < 0 || i >= g->wide || j >= g->deep) break;
    if (i * g->deep + j == at) continue;
    at = i * g->deep + j, m = g->first[at] - 1, end = g->first[at + 1];
  }
  X[k] = px, Y[k] = py;
}
API(bend) void bend(f64 *X, f64 *Y, u8 *fixed, i32 L, f64 *x, f64 *y, f64 *r, i32 many, i32 rounds, f64 *room) {
  i32 third = (L + 2) / 3; f64 *U = room, *V = U + L, *x3 = V + L, *y3 = x3 + third, *r3 = y3 + third; i32 *left = (i32 *)(r3 + third);
  Squares around = {x, y, r}, others = {x3, y3, r3};
  left += squares(&around, many, left);
  for (i32 k = 0; k < third; k++) r3[k] = 5.5;
  for (i32 n = 0; n < rounds; n++) {
    __builtin_memcpy(U, X, L * 8), __builtin_memcpy(V, Y, L * 8);
    i32 o = n % 5 == 0;
    if (o) { for (i32 k = 0; k < third; k++) x3[k] = U[k * 3], y3[k] = V[k * 3]; squares(&others, third, left); }
    for (i32 k = 0; k < L; k++) {
      if (fixed[k]) continue;
      i32 a = k < 2 ? k + L - 2 : k - 2, b = k ? k - 1 : L - 1, c = k + 1 < L ? k + 1 : 0, d = k + 2 < L ? k + 2 : k + 2 - L;
      X[k] += ((4 * (U[b] + U[c]) - U[a] - U[d]) / 6 * .8 + (U[b] + U[c]) / 2 * .2 - X[k]) * .7;
      Y[k] += ((4 * (V[b] + V[c]) - V[a] - V[d]) / 6 * .8 + (V[b] + V[c]) / 2 * .2 - Y[k]) * .7;
      if (o) clear(X, Y, k, &others, L);
      clear(X, Y, k, &around, 0);
    }
  }
}

// ---------- how the land lies ----------

#define ASK(k, n) { i32 n_ = (n); if (n_ >= 0 && n_ != who[k]) { f64 u = X[k] - x[n_], v = Y[k] - y[n_]; if (__builtin_sqrt(u * u + v * v) - r[n_] <= far[k] + 1e-6) { f64 d = hypot2(u, v) - r[n_]; if (d < far[k]) far[k] = d, who[k] = n_; } } }
API(nearest) void nearest(i32 cols, i32 j0, i32 j1, i32 rows, i32 up, f32 *X, f32 *Y, f64 *x, f64 *y, f64 *r, f32 *far, i32 *who) {
  i32 end = cols - 1;
  if (!up) for (i32 j = j0; j < j1; j++) {
    i32 row = j * cols;
    for (i32 i = 0, k = row; i < cols; i++, k++) {
      if (i) ASK(k, who[k - 1])
      if (!j) continue;
      ASK(k, who[k - cols])
      if (i) ASK(k, who[k - cols - 1])
      if (i < end) ASK(k, who[k - cols + 1])
    }
    for (i32 k = row + end - 1; k >= row; k--) ASK(k, who[k + 1])
  }
  else for (i32 j = j1 - 1; j >= j0; j--) {
    i32 row = j * cols;
    for (i32 i = end, k = row + end; i >= 0; i--, k--) {
      if (i < end) ASK(k, who[k + 1])
      if (j == rows - 1) continue;
      ASK(k, who[k + cols])
      if (i) ASK(k, who[k + cols - 1])
      if (i < end) ASK(k, who[k + cols + 1])
    }
    for (i32 k = row + 1; k <= row + end; k++) ASK(k, who[k - 1])
  }
}
static inline f64 one(const f32 *at, f64 x, f64 y) {
  f64 fx = __builtin_floor(x), fy = __builtin_floor(y), u = x - fx, v = y - fy; i32 a = (i32)fx & 63, b = (i32)fy & 63, c = (a + 1) & 63, d = (b + 1) & 63;
  u = u * u * (3 - 2 * u), v = v * v * (3 - 2 * v);
  return (at[b * 64 + a] * (1 - u) + at[b * 64 + c] * u) * (1 - v) + (at[d * 64 + a] * (1 - u) + at[d * 64 + c] * u) * v;
}
static inline f64 hills(const f32 *at, f64 size, f64 x, f64 y) { return one(at, x / size + 9.3, y / size + 4.1) * .66 + one(at, x / size * 2.3, y / size * 2.3) * .34; }
// Two cells at a time.
API(lie) void lie(i32 from, i32 to, f32 *X, f32 *Y, f32 *clear, f32 *wet, f64 *levels, i32 many, f64 *stops, i32 stopping, f32 *bump, f32 *lake, f32 *tone, f32 *rise, f32 *pond, f32 *green) {
  for (i32 k = from; k < to; k += 2) {
    i32 k1 = k + 1 < to ? k + 1 : k;
    v128_t x = wasm_f64x2_make(X[k], X[k1]), y = wasm_f64x2_make(Y[k], Y[k1]), sum = wasm_f64x2_splat(22 * .0006), all = wasm_f64x2_splat(.0006), least = wasm_f64x2_splat(.35), unit = wasm_f64x2_splat(1);
    for (i32 n = 0; n < many; n += 4) {
      v128_t u = wasm_f64x2_sub(x, wasm_v128_load64_splat(levels + n)), v = wasm_f64x2_sub(y, wasm_v128_load64_splat(levels + n + 1));
      v128_t e = wasm_f64x2_pmax(least, wasm_f64x2_sub(wasm_f64x2_sqrt(wasm_f64x2_add(wasm_f64x2_mul(u, u), wasm_f64x2_mul(v, v))), wasm_v128_load64_splat(levels + n + 2)));
      v128_t w = wasm_f64x2_div(unit, wasm_f64x2_mul(wasm_f64x2_mul(e, e), e));
      sum = wasm_f64x2_add(sum, wasm_f64x2_mul(wasm_v128_load64_splat(levels + n + 3), w)), all = wasm_f64x2_add(all, w);
    }
    v128_t mean = wasm_f64x2_div(sum, all); f64 m[2] = {wasm_f64x2_extract_lane(mean, 0), wasm_f64x2_extract_lane(mean, 1)};
    for (i32 q = k; q <= k1; q++) {
      f64 px = X[q], py = Y[q], t = max(0, wet[q]) / 2.4, valley = 20 * js_exp(-(t * t)) * ease((f64)clear[q] / 2);
      rise[q] = m[q - k] + (hills(bump, 6, px, py) - .3) * 66 * ease((clear[q] - .8) / 6) - valley;
      pond[q] = max((.34 - hills(lake, 13, px, py)) * 9 - max(0, 3 - (f64)clear[q]) * 1.2 - max(0, (f64)rise[q] - 46) * .1, -(f64)wet[q] * 1.3);
      for (i32 n = 0; n < stopping; n += 2) {
        f64 u = px - stops[n], v = py - stops[n + 1];
        if (__builtin_fabs(u) > 7 || __builtin_fabs(v) > 7) continue;
        f64 e = hypot2(u, v);
        if (e < 6.5) pond[q] -= (6.5 - e) * 1.6;
      }
      green[q] = hills(tone, 7, px, py) * 4.6 - .9;
    }
  }
}

// ---------- how the sea lies, see web/isles.js ----------

typedef struct { f64 x, y, r, c, s, along, turn, gap, high, atoll; } Isle;
#define PI 3.141592653589793
static inline f64 off(const Isle *q, f64 x, f64 y, f64 rough) {
  f64 a = x - q->x, b = y - q->y, u = (a * q->c + b * q->s) / q->along, v = (b * q->c - a * q->s) * q->along, d = __builtin_sqrt(u * u + v * v);
  if (!q->atoll) return d - q->r + (rough - .5) * q->r * .9;
  f64 t = js_atan2(v, u), way = t - q->gap, open = (way > PI ? way - 2 * PI : way < -PI ? way + 2 * PI : way) * 2.6;
  f64 ring = .62 + .3 * js_sin(t * 2 + q->turn) + .24 * js_sin(t * 3 + q->turn * 2) - 2.4 * js_exp(-(open * open));
  f64 out = __builtin_fabs(d - q->r) - ring + (rough - .5) * .5;
  return d < q->r ? min(out, .72) : out;
}
// `track` has its points two by two, and `small` is so many numbers.
API(sea) void sea(i32 from, i32 to, f32 *X, f32 *Y, f32 *clear, f64 *levels, i32 many, f64 *track, i32 points, Isle *all, i32 small, f32 *coast, f32 *inlet, f32 *shelf, f32 *tone, f32 *bump, f32 *rise, f32 *pond, f32 *green) {
  for (i32 k = from; k < to; k++) {
    f64 x = X[k], y = Y[k], rough = hills(inlet, 2.2, x, y), core = clear[k], sum = 0, weight = 0, home = 99, near = 1e9, next = 1e9;
    for (i32 n = 0; n < many; n += 4) {
      f64 u = x - levels[n], v = y - levels[n + 1], r = levels[n + 2], d = __builtin_sqrt(u * u + v * v), o = d - r, m = max(.35, o), e = 1 / (m * m * m);
      core = min(core, d - (r - 3) * .8), sum += levels[n + 3] * e, weight += e, home = min(home, o);
      if (o < near) next = near, near = o; else if (o < next) next = o;
    }
    if (home < 3.5) {
      v128_t best = wasm_f64x2_splat(1e9), px = wasm_f64x2_splat(x), py = wasm_f64x2_splat(y);
      for (i32 n = 0; n < points * 2; n += 4) {
        v128_t a = wasm_v128_load(track + n), b = wasm_v128_load(track + n + 2), u = wasm_f64x2_sub(wasm_i64x2_shuffle(a, b, 0, 2), px), v = wasm_f64x2_sub(wasm_i64x2_shuffle(a, b, 1, 3), py);
        best = wasm_f64x2_pmin(best, wasm_f64x2_add(wasm_f64x2_mul(u, u), wasm_f64x2_mul(v, v)));
      }
      core = min(core, __builtin_sqrt(min(wasm_f64x2_extract_lane(best, 0), wasm_f64x2_extract_lane(best, 1))) - .9 + max(0, home) * .7);
    }
    f64 deep = max(core - 1.4 - max(0, hills(coast, 5.5, x, y) - .3) * 5.2 - rough * .7, min(2.1 + rough - (next - near) / 2, (f64)clear[k] - .8)), up = sum / weight, room = clear[k];
    for (const Isle *q = all, *end = (const Isle *)((f64 *)all + small); q < end; q++) {
      if (!(__builtin_fabs(q->x - x) < q->r * 1.5 + 9 && __builtin_fabs(q->y - y) < q->r * 1.5 + 9)) continue;
      f64 d = off(q, x, y, rough);
      if (d < deep) deep = d, room = 99, up = q->high;
    }
    f64 inland = -deep;
    pond[k] = deep > 0 ? deep * (.75 + hills(shelf, 11, x, y) * 1.25) : deep;
    rise[k] = inland > 0 ? min(1, inland / .8) * 2.4 + up * ease((inland - .5) / 1.9) + (hills(bump, 4, x, y) - .35) * 20 * ease((min(inland, room) - 1.4) / 2.6) : 0;
    green[k] = hills(tone, 6, x, y) * 4.4 - .2 - ease((inland - 1) / 4) * .9;
  }
}

// ---------- the picture ----------
// Which ink a spot of the meadow has, as `pick` in web/biomes/meadow/land.js.
static inline i32 meadowly(f64 deep, f64 tint, f64 b, i32 crop, i32 face) {
  enum { WET = 0, SAND = 3, GREEN = 4, CROP = 8, BARE = 16 };
  if (face) return BARE + (face > 1 + b);
  if (deep > 0) return WET + (i32)min(2, max(0, __builtin_floor(2.4 - deep * 2.2 + b)));
  return deep > -.28 ? SAND : crop ? CROP + crop - 1 : GREEN + (i32)max(0, min(3, __builtin_floor(tint + b * .5 + .25)));
}

// Which ink a spot of the archipelago has, as `pick` in web/isles.js.
#define PATCH(x, y) (f64)p[((y) & 255) << 8 | ((x) & 255)]
static inline i32 islely(const f32 *p, f64 deep, f64 tint, i32 i, i32 v, f64 b) {
  enum { SURF = 7, CORAL = 9, DUNE = 11, LEAF = 14 };
  f64 slow = PATCH(i >> 1, v), quick = PATCH(i * 2 + 90, v * 4 + 40);
  if (deep > 0) {
    if (deep < .1 + slow * .1) return SURF + (b > .7);
    if (__builtin_fabs(deep - .42 - slow * .3) < .05 && quick > .42) return SURF + 1;
    if (deep > .7 && deep < 3 && PATCH(i * 3 + 30, v * 6 + 70) > .8 - .12 * b && slow > .45) return CORAL + (b > .5);
    f64 tone = deep < 1.2 ? deep * 1.7 : deep < 3 ? 2.04 + (deep - 1.2) * .75 : 3.4 + (deep - 3) * .36;
    if (deep > 2.4 && (i * 7 + v * 131 + (v * v * 17 >> 3)) % 211 < 4 && quick > .5) return (i32)max(2, min(5, __builtin_floor(tone) - 1));
    return (i32)max(0, min(6, __builtin_floor(tone + (slow - .5) * .9 + (b - .5) * .8 + .25)));
  }
  f64 strand = .75 + slow * .85;
  if (deep > -.2 - b * .08) return DUNE;
  if (deep > -strand - (b - .5) * .3) return DUNE + 1 + (b + (quick - .5) * .7 > .62);
  return LEAF + (i32)max(0, min(4, __builtin_floor(tint + (b - .5) * .8 + (deep > -strand - .5 ? 1.1 : .3))));
}

static inline u32 part(f64 dark, f64 v, f64 f) { return (u32)__builtin_nearbyint(dark + (v - dark) * f); }
typedef struct { i32 w, h, cols, rows; f32 *maps[6], *columns; u8 *crops, *shadow, *kind; u32 *dots; i32 *from; f64 *parts; u32 *whole; const f32 *patches; i32 variant; f64 stage[3], bayer[16], sunk; } Wild;  // `variant` says which biome's `pick` it is
API(wild) void wild(const Wild *l, i32 from, i32 to) {
  i32 w = l->w, h = l->h, rows = l->rows; f64 sunk = l->sunk; f32 *C[6]; for (i32 m = 0; m < 6; m++) C[m] = l->columns + m * rows;
  f32 *up = C[0], *ea = C[1], *so = C[2], *br = C[3], *po = C[4], *gr = C[5]; f64 S0 = l->stage[0], S1 = l->stage[1], S2 = l->stage[2];
  for (i32 i = from; i < to; i++) {
    i32 left = i >> 2; f64 p = (i & 3) / 4.;
    for (i32 m = 0; m < 6; m++) { const f32 *f = l->maps[m] + left; f32 *out = C[m]; for (i32 j = 0; j < rows; j++, f += l->cols) out[j] = f[0] * (1 - p) + f[1] * p; }
    for (i32 j = 0, last = -1, pool = 0; j < h; j++) {
      i32 n = j >> 2; f64 g = (j & 3) / 4., r = 1 - g, deep = po[n] * r + po[n + 1] * g; i32 row = (i32)ROUND(j - (up[n] * r + up[n + 1] * g - (deep > 0 ? sunk : 0)) / 2);
      i32 hides = pool && deep <= 0;
      if (row <= last && last >= 0 && !hides) continue;
      i32 k = j * w + i, crop = l->crops[k], dark = l->shadow[k];
      f64 tint = gr[n] * r + gr[n + 1] * g, f = br[n] * r + br[n + 1] * g, slope = (ea[n] * r + ea[n + 1] * g) * .62 - (so[n] * r + so[n + 1] * g) * .16;
      u8 what = deep > 0 ? 0 : 4;
      for (i32 v = (row < last + 1 ? row : last + 1) > 0 ? (row < last + 1 ? row : last + 1) : 0, m = v * w + i; v <= (row > last ? row : last) && v < h; v++, m += w) {
        f64 b = l->bayer[(v & 3) * 4 + (i & 3)]; i32 ink, light = 3;
        i32 face = sunk && deep > 0 && !pool && last >= 0 && v < row ? v - last : 0;
        switch (l->variant) {
          case 1: ink = islely(l->patches, deep, tint, i, v, b); break;
          default: ink = meadowly(deep, tint, b, crop, face);
        }
        if (deep <= 0) light = (i32)max(0, min(6, ROUND(slope * 6 + (b - .5) * .3) + 3));
        i32 q = ink * 14 + light * 2 + dark; const f64 *c = l->parts + q * 3;
        l->dots[m] = f == 1 ? l->whole[q] : 0xff000000u | part(S2, c[2], f) << 16 | part(S1, c[1], f) << 8 | part(S0, c[0], f);
        l->from[m] = j, l->kind[m] = what;
      }
      if (row > last) last = row, pool = deep > 0;
    }
  }
}
API(twice) void twice(const u32 *dots, u32 *all, i32 w, i32 h) {
  for (i32 j = 0; j < h; j++, dots += w, all += 4 * w) {
    i32 i = 0;
    for (; i + 4 <= w; i += 4) { v128_t v = wasm_v128_load(dots + i); wasm_v128_store(all + 2 * i, wasm_i32x4_shuffle(v, v, 0, 0, 1, 1)); wasm_v128_store(all + 2 * i + 4, wasm_i32x4_shuffle(v, v, 2, 2, 3, 3)); }
    for (; i < w; i++) all[2 * i] = all[2 * i + 1] = dots[i];
    __builtin_memcpy(all + 2 * w, all, 8 * w);
  }
}
typedef struct { i32 W, H, cols; f32 *rise, *east, *south, *glow; u8 *flat, *kind, *kinds; i32 *from; u32 *all; f64 *parts, stage[3], bayer[16]; } Built;
API(built) void built(const Built *l, i32 from, i32 to) {
  i32 W = l->W, H = l->H, w = W / 2, cols = l->cols; const u8 *flat = l->flat; f64 S0 = l->stage[0], S1 = l->stage[1], S2 = l->stage[2];
  for (i32 j = from; j < to; j++) {
    i32 first = (j >> 3) * cols; f64 b = (j & 7) / 8.; const u8 *row = flat + j * W;
    for (i32 i = 0; i < W; i++) {
      if (!(i & 15)) while (i + 16 <= W && !wasm_v128_any_true(wasm_v128_load(row + i))) i += 16;
      if (i >= W) break;
      i32 ink = row[i];
      if (!ink) continue;
      i32 q = first + (i >> 3), p = q + cols; f64 a = (i & 7) / 8., w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b;
#define HERE(f) (f[q] * w0 + f[q + 1] * w1 + f[p] * w2 + f[p + 1] * w3)
      i32 v = (i32)ROUND(j - HERE(l->rise));
      if (v < 0 || v >= H) continue;
      i32 m = (v >> 1) * w + (i >> 1);
      if (l->from[m] * 2 > j + 9) continue;
      f64 e = HERE(l->east), s = HERE(l->south), f = HERE(l->glow), g = l->bayer[((v >> 1) & 3) * 4 + ((i >> 1) & 3)];
      const f64 *c = l->parts + (ink * 7 + (i32)max(0, min(6, ROUND((e * .62 - s * .16) * 6 + (g - .5) * .3) + 3))) * 3;
      u32 now = 0xff000000u | (u32)(S2 + (c[2] - S2) * f) << 16 | (u32)(S1 + (c[1] - S1) * f) << 8 | (u32)(S0 + (c[0] - S0) * f);
      l->all[v * W + i] = now, l->kind[m] = l->kinds[ink];
      if (v + 1 < H && row[i + W]) l->all[(v + 1) * W + i] = now;
    }
  }
}
