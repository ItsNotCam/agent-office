// Fading things in, over a fifth of a second.
import {calm} from './common.js';

const FADE = 200;
export const appear = el => calm() || el.animate([{opacity: 0}, {opacity: 1}], {duration: FADE, easing: 'ease-out'});

// Keeps what the canvas shows now, and returns what to call once the new drawing is on it: the old one then fades away on top.
export function dissolve(canvas) {
  const at = canvas.getBoundingClientRect();
  if (calm() || !at.width) return () => {};
  const old = Object.assign(document.createElement('canvas'), {width: canvas.width, height: canvas.height, className: 'ghost'});
  old.getContext('2d').drawImage(canvas, 0, 0);
  return () => {
    const {left, top} = canvas.parentElement.getBoundingClientRect();
    Object.assign(old.style, {left: `${at.left - left}px`, top: `${at.top - top}px`, width: `${at.width}px`, height: `${at.height}px`, imageRendering: canvas.style.imageRendering});
    canvas.after(old);
    old.animate([{opacity: 1}, {opacity: 0}], {duration: FADE, easing: 'ease-out', fill: 'forwards'}).onfinish = () => old.remove();
  };
}
