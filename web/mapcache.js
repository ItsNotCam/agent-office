// Finished maps, kept in the browser, so the next load shows one at once instead of painting it again.
const KEEP = 4;  // a city waking up or falling asleep makes another picture, so more than one is worth having
const ask = request => new Promise((done, fail) => { request.onsuccess = () => done(request.result); request.onerror = () => fail(request.error); });

let opening = null;
async function maps(mode) {
  if (!opening) {
    const request = indexedDB.open('maps', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('maps');
    opening = ask(request);
  }
  return (await opening).transaction('maps', mode).objectStore('maps');
}

// The picture kept under this key, or null. Whatever goes wrong, the map is just painted.
export async function saved(key) {
  try {
    const found = await ask((await maps('readonly')).get(key));
    if (!found) return null;
    const image = await createImageBitmap(found.png), out = Object.assign(document.createElement('canvas'), {width: image.width, height: image.height});
    out.getContext('2d').drawImage(image, 0, 0);
    image.close();
    return Object.assign(out, {spots: found.spots});
  } catch { return null; }
}

// Keeps a picture as it is right now, before snow or lights go on it.
export async function save(key, picture) {
  const spots = {...picture.spots, kind: picture.spots.kind.slice()}, making = picture.convertToBlob?.() ?? new Promise(done => { picture.toBlob(done); });
  try {
    const png = await making, store = await maps('readwrite');
    store.put({png, spots, at: Date.now()}, key);
    const keys = store.getAllKeys(), all = await ask(store.getAll()), old = all.map((m, n) => [m.at, keys.result[n]]).sort((a, b) => b[0] - a[0]).slice(KEEP);
    for (const [, k] of old) store.delete(k);
  } catch {}  // no room, or no storage at all
}
