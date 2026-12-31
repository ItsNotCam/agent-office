// The wasteland: a dull, wide land long after some disaster, and people who made the best of it. Shelters behind a six-bladed shutter in grey mountains, a town round a satellite that
// fell from the sky, one round an old big wheel, tidy settlements and leaning shanty towns, and between them a cracked road on which beetles as large as vans pull covered wagons.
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
  towns, land, paint, map, city, train, looks, air, plane, kinds,
};
