// The way back to the city: the door every room has, besides the button in the corner. It opens when you point at either.
export const ID = 'exit';

// Hangs the doorway over the door in the finished scene's wall, as something you can point at.
export function place(s) {
  const door = s.things.find(t => /^door-(.+-)?r$/.test(t.name)), look = door.name.slice(4);
  s.exit = {x: door.x, y: door.y, look, thing: Object.assign(s.put(`doorway${look}`, door.x, door.y, {solid: false}), {group: ID, order: -9})};
  return s;
}
export function open(s, on) {
  if (!s.exit) return;
  const name = `doorway${on ? '-open' : ''}${s.exit.look}`;
  if (s.exit.thing.name === name) return;
  s.exit.thing.name = name;
  s.edges.delete(`group ${ID}`);  // its outline is another one now
}

// The sign over it. The button in the corner does the same, so the keyboard skips this one.
export const tag = `<button class="tag way" data-chat="" data-agent="${ID}" tabindex="-1" aria-label="Back to city"><b>Exit</b></button>`;
export const spot = s => s.spot(s.exit.x + 1, s.exit.y, 47);
