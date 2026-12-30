// When the sun rises and sets, worked out from the date and the time zone.
const MINUTE = 6e4, DAY = 864e5;
const TURN = 35 * MINUTE;  // dawn and dusk are this long on either side of sunrise and sunset

// The main city of a time zone: how far north and how far east it is.
const CITIES = new Map(`America/New_York 40.7 -74|America/Detroit 42.3 -83|America/Toronto 43.7 -79.4|America/Montreal 45.5 -73.6|America/Halifax 44.6 -63.6|America/St_Johns 47.6 -52.7|America/Chicago 41.9 -87.6
America/Winnipeg 49.9 -97.1|America/Indiana/Indianapolis 39.8 -86.2|America/Indianapolis 39.8 -86.2|America/Kentucky/Louisville 38.3 -85.8|America/Regina 50.5 -104.6|America/Denver 39.7 -105
America/Boise 43.6 -116.2|America/Edmonton 53.5 -113.5|America/Phoenix 33.4 -112.1|America/Los_Angeles 34.1 -118.2|America/Vancouver 49.3 -123.1|America/Tijuana 32.5 -117|America/Anchorage 61.2 -149.9
Pacific/Honolulu 21.3 -157.9|America/Puerto_Rico 18.5 -66.1|America/Mexico_City 19.4 -99.1|America/Monterrey 25.7 -100.3|America/Havana 23.1 -82.4|America/Panama 9 -79.5
Europe/London 51.5 -.1|Europe/Dublin 53.3 -6.3|Europe/Lisbon 38.7 -9.1|Atlantic/Reykjavik 64.1 -21.9|Europe/Paris 48.9 2.4|Europe/Brussels 50.9 4.4|Europe/Amsterdam 52.4 4.9|Europe/Luxembourg 49.6 6.1
Europe/Berlin 52.5 13.4|Europe/Zurich 47.4 8.5|Europe/Madrid 40.4 -3.7|Europe/Rome 41.9 12.5|Europe/Malta 35.9 14.5|Europe/Vienna 48.2 16.4|Europe/Prague 50.1 14.4|Europe/Bratislava 48.1 17.1
Europe/Warsaw 52.2 21|Europe/Budapest 47.5 19|Europe/Ljubljana 46.1 14.5|Europe/Zagreb 45.8 16|Europe/Sarajevo 43.9 18.4|Europe/Belgrade 44.8 20.5|Europe/Skopje 42 21.4|Europe/Tirane 41.3 19.8
Europe/Copenhagen 55.7 12.6|Europe/Oslo 59.9 10.8|Europe/Stockholm 59.3 18.1|Europe/Helsinki 60.2 24.9|Europe/Tallinn 59.4 24.8|Europe/Riga 56.9 24.1|Europe/Vilnius 54.7 25.3|Europe/Athens 38 23.7
Europe/Sofia 42.7 23.3|Europe/Bucharest 44.4 26.1|Europe/Chisinau 47 28.9|Europe/Kiev 50.5 30.5|Europe/Kyiv 50.5 30.5|Europe/Minsk 53.9 27.6|Europe/Istanbul 41 29|Europe/Moscow 55.8 37.6
America/Sao_Paulo -23.6 -46.6|America/Argentina/Buenos_Aires -34.6 -58.4|America/Buenos_Aires -34.6 -58.4|America/Bogota 4.7 -74.1|America/Lima -12 -77|America/Santiago -33.4 -70.7
Africa/Cairo 30 31.2|Africa/Lagos 6.5 3.4|Africa/Nairobi -1.3 36.8|Africa/Johannesburg -26.2 28|Asia/Jerusalem 31.8 35.2|Asia/Riyadh 24.7 46.7|Asia/Dubai 25.2 55.3|Asia/Karachi 24.9 67
Asia/Kolkata 22.6 88.4|Asia/Calcutta 22.6 88.4|Asia/Dhaka 23.8 90.4|Asia/Bangkok 13.8 100.5|Asia/Jakarta -6.2 106.8|Asia/Singapore 1.4 103.8|Asia/Manila 14.6 121|Asia/Hong_Kong 22.3 114.2
Asia/Shanghai 31.2 121.5|Asia/Taipei 25 121.6|Asia/Seoul 37.6 127|Asia/Tokyo 35.7 139.7|Australia/Perth -32 115.9|Australia/Adelaide -34.9 138.6|Australia/Brisbane -27.5 153
Australia/Sydney -33.9 151.2|Australia/Melbourne -37.8 145|Pacific/Auckland -36.9 174.8`.split(/[|\n]/).map(s => {
  const [zone, lat, lon] = s.split(' ');
  return [zone, {lat: +lat, lon: +lon, place: zone.split('/').at(-1).replaceAll('_', ' ')}];
}));
// For a zone that isn't listed it's a spot on the equator, as far east as the clock says.
export const here = () => CITIES.get(Intl.DateTimeFormat().resolvedOptions().timeZone) ?? {lat: 0, lon: -new Date().getTimezoneOffset() / 4, place: null};

// The usual formula for sunrise and sunset, on this day of the calendar there. Where the sun stays up or down all day, `stays` is 1 or 0 instead.
export function sunOn({lat, lon}, year, month, day) {
  const sin = d => Math.sin(d * Math.PI / 180), at = Date.UTC(year, month, day) / DAY - 10957 - lon / 360;  // days since the start of 2000, by the sun
  const m = 357.5291 + .98560028 * at, l = m + 1.9148 * sin(m) + .02 * sin(2 * m) + .0003 * sin(3 * m) + 282.9372;  // where the earth is on its way around the sun
  const noon = (at + .0053 * sin(m) - .0069 * sin(2 * l) + 10957.5) * DAY, tilt = sin(l) * sin(23.44), half = (sin(-.833) - sin(lat) * tilt) / (sin(90 - lat) * Math.sqrt(1 - tilt * tilt));
  if (Math.abs(half) >= 1) return {noon, stays: half < 0 ? 1 : 0};
  const long = Math.acos(half) / 2 / Math.PI * DAY;
  return {noon, rise: noon - long, set: noon + long};
}

let days = [], of = '';  // the sun yesterday, today and tomorrow, and which day that is
function around(t) {
  const d = new Date(t), key = d.toDateString();
  if (key !== of) of = key, days = [-1, 0, 1].map(k => sunOn(here(), d.getFullYear(), d.getMonth(), d.getDate() + k));
  return days;
}
// Today's sun: {rise, set} or {stays}, and `place`, the city it's worked out for.
export const today = t => ({...around(t)[1], place: here().place});
// How light it is, from 0 at night to 1 by day, and whether that's going up.
export function light(t) {
  let up = 0, rising = true;
  for (const {noon, rise, set, stays} of around(t)) {
    const v = stays === undefined ? Math.max(0, Math.min(1, (t - rise + TURN) / 2 / TURN, (set - t + TURN) / 2 / TURN)) : Math.abs(t - noon) <= DAY / 2 ? stays : 0;
    if (v > up) up = v, rising = t < noon;
  }
  return {up, rising};
}
