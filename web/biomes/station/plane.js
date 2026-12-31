// What flies between the wheels: a small shuttle, white and orange, with wings that sweep back, a fin over each and two engines. See biomes/meadow/plane.js for how it's put together.
const WHITE = [244, 238, 226], FRAMES = 6, {sin, PI} = Math, lick = (n, times, from) => sin((n * times / FRAMES + from) * 2 * PI);  // the last frame goes over into the first
const fire = (n, from) => { const long = 4.6 + 1.1 * lick(n, 2, from) + .5 * lick(n, 1, from); return {tube: [[-7.4 - long, .08, .08, 0], [-7.4 - long * .55, .5, .5, 0], [-7.4 - long * .15, .86, .86, 0], [-7.4, .8, .8, 0]], ink: ['ember', 'fire', 'core']}; };
export default {
  called: 'shuttle',
  ink: {white: WHITE, orange: [236, 112, 52], deep: [176, 72, 44], belly: [98, 100, 122], bell: [58, 58, 78], core: [230, 250, 255, 1], fire: [122, 208, 255, 1], ember: [92, 118, 240, 1], skin: [54, 72, 116], cap: WHITE, scarf: [236, 112, 52], wood: [70, 74, 92]},
  parts: [
    {tube: [[-6.4, 1.9, 1.4, 0], [-5.2, 2.6, 1.9, 0], [-1, 2.8, 2.1, 0], [2.6, 2.6, 2, 0], [5.2, 1.9, 1.45, -.2], [7.2, 1, .8, -.45], [8.2, .25, .25, -.55]], ink: ['belly', 'white', 'white', 'white', 'orange', 'orange'], stripe: 'orange'},
    {wing: [[2, -6.2, 2.6, -.9, .6], [4.6, -6.6, -1, -.9, .46], [7.1, -7, -4, -.9, .3]], both: true, ink: ['white', 'orange']},
    {fin: [[-.6, -6.4, -3, .4], [1.7, -7.2, -4.5, .32], [3.4, -7.9, -6, .22]], v: 3.5, both: true, ink: ['white', 'orange']},
    {box: [[-6, -3], [-.5, .5], [1.7, 2.6]], ink: 'belly'},
    {tube: [[-7.6, 1.15, 1.15, 0], [-6.9, 1, 1, 0], [-6.2, .7, .7, 0]], v: 1.35, both: true, ink: 'bell'},
    {box: [[-5, -4.3], [6.9, 7.4], [-1.15, -.6]], ink: 'starboard'}, {box: [[-5, -4.3], [-7.4, -6.9], [-1.15, -.6]], ink: 'port'},
  ],
  propellers: [], frames: Array.from({length: FRAMES}, (_, n) => [{...fire(n, 0), v: 1.35}, {...fire(n, .4), v: -1.35}, ...n < FRAMES / 2 ? [{box: [[-8, -7.4], [-.3, .3], [2.4, 3]], ink: 'tail'}] : []]),
};
