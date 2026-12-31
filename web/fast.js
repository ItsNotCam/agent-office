// The heaviest loops of charting and painting the land in WebAssembly, which wasm/land.c is made into. They do to the bit what the JavaScript next to
// where they're called does, only faster, and that takes over where they can't be loaded. Only the worker loads them.
let made = null;
export async function load() {
  try { made = await WebAssembly.compileStreaming(fetch(new URL('./land.wasm', import.meta.url))); } catch (e) { console.warn(e); }
}
// The loops with `room` bytes of memory of their own, or null. `take` makes a typed array in it, of so many zeros or of what's in a list, and
// `at` says where arrays are, as the loops want to know. The arrays are lost to other workers and pages, so what they get has to be a copy.
export function fast(room) {
  if (!made) return null;
  const STACK = 65536, memory = new WebAssembly.Memory({initial: Math.ceil((room + STACK) / 65536) + 1});
  const env = {__linear_memory: memory, __stack_pointer: new WebAssembly.Global({value: 'i32', mutable: true}, STACK), __indirect_function_table: new WebAssembly.Table({initial: 0, element: 'anyfunc'}), exp: Math.exp, sin: Math.sin, atan2: Math.atan2};
  let end = STACK;
  const take = (Kind, what) => {
    const many = what.length ?? what, out = new Kind(memory.buffer, end, many);
    end = end + out.byteLength + 15 & ~15;
    if (what.length !== undefined) out.set(what);
    return out;
  };
  return {...new WebAssembly.Instance(made, {env}).exports, take, at: (...all) => all.map(a => a.byteOffset)};
}
// The same `take` without them.
export const plain = (Kind, what) => new Kind(what);
