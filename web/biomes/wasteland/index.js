// The wasteland, long after the bombs, and people who made the best of it. Vaults behind a great cog in grey mountains, a town round a bomb that never went off, one in an old ball field,
// tidy settlements, some of them at a red filling station, and leaning shanty towns. Between them goes a cracked road on which cows with two heads pull covered wagons.
import sprites from './sprites.js';  // first, so that the files below find them
import air from './air.js';
import city from './city.js';
import {land, paint, towns} from './land.js';
import looks from './looks.js';
import map from './map.js';
import plane from './plane.js';
import {kinds} from './places.js';
import train from './train.js';

export default {
  key: 'wasteland', name: 'Wasteland',
  picture: ['   ggG   ', '  gggGG  ', ' ggrrgGG ', ' grccrGGG', ' grccrGGG', 'sssrrssss', 'ssssssyss', 'kkykkykkk', 'sssssssss'],
  ink: {g: '#a9a89d', G: '#64666a', r: '#ca4632', c: '#fff0b2', s: '#918666', k: '#565b60', y: '#e4a226'},
  sprites, towns, land, paint, map, city, train, looks, air, plane, kinds,
};
