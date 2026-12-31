// What the ride through the wasteland has faces of that no other land has: its earth, and the hide of its oxen.
import * as shared from '../../skins.js';

const EARTH = shared.OWN, HIDE = EARTH + 1;
export const MADE = {...shared.MADE, EARTH, HIDE};
export const faces = shared.skins({
  [EARTH]: 'c = soil(.4 + (own / 97. - .5), floor(v_at.xy * 20. + .001) / 20., 0.), done = true;',
  [HIDE]: `
        // By where on the animal it is, so that it goes on from one face to the next: a patched hide, bald and sore in places, with hair that hangs down.
        vec3 o = floor((v_at - u_place) * u_turn * 60. + .001) / 60.;
        float patch_ = noise3(o * 7. + 3.), bald = noise3(o * 9. + 21.);
        if (patch_ > .54) ink = mix(ink, vec3(.6, .52, .42), .78);
        if (bald > .72) ink = mix(ink, vec3(.52, .32, .28), .7);
        t = floor(v_kind.w * 5. - 5. + (hash(floor(vec2(o.x * 60. + o.y * 60., o.z * 20.)) + 5.) - .5) * 1.7);
        if (abs(patch_ - .54) < .014) t -= 1.;
      `,
});
