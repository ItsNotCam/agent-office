// Asks for the sprites of the biome that was picked, which else would wait until all of the page's code is there. The server fills in where each biome's are.
{
  const src = JSON.parse(document.currentScript.dataset.sprites)[localStorage.getItem('biome')];
  if (src) document.head.append(Object.assign(document.createElement('link'), {rel: 'preload', as: 'image', href: src}));
}
