// Which trains run, on the map and in the cities: ordinary ones on a track, or futuristic ones that hang from a beam overhead. Kept in the browser.
export const TYPES = [['default', 'Default'], ['futuristic', 'Futuristic']];
let type = TYPES.map(([k]) => k).find(k => k === localStorage.getItem('train-type')) ?? 'default';
export const running = () => type;
export const hung = () => type === 'futuristic';  // from a beam
// Has another type run. Whoever draws trains hears of it by a `trains` event.
export function run(which) {
  if (which === type) return;
  type = which;
  localStorage.setItem('train-type', which);
  document.dispatchEvent(new Event('trains'));
}
