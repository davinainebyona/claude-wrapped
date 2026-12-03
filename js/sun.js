// Sunrise and sunset in local clock hours, good to a few minutes.
// Enough to paint daylight behind a year of messages; not for navigation.

export const PLACES = [
  { id: 'kampala', name: 'Kampala', tz: ['Africa/Kampala'], lat: 0.35, lon: 32.58 },
  { id: 'nairobi', name: 'Nairobi', tz: ['Africa/Nairobi', 'Africa/Dar_es_Salaam', 'Africa/Addis_Ababa'], lat: -1.29, lon: 36.82 },
  { id: 'lagos', name: 'Lagos', tz: ['Africa/Lagos', 'Africa/Accra'], lat: 6.52, lon: 3.38 },
  { id: 'johannesburg', name: 'Johannesburg', tz: ['Africa/Johannesburg', 'Africa/Harare'], lat: -26.2, lon: 28.05 },
  { id: 'cairo', name: 'Cairo', tz: ['Africa/Cairo'], lat: 30.04, lon: 31.24 },
  { id: 'london', name: 'London', tz: ['Europe/London', 'Europe/Dublin', 'Europe/Lisbon'], lat: 51.51, lon: -0.13 },
  { id: 'paris', name: 'Paris', tz: ['Europe/Paris', 'Europe/Brussels', 'Europe/Amsterdam', 'Europe/Madrid'], lat: 48.86, lon: 2.35 },
  { id: 'berlin', name: 'Berlin', tz: ['Europe/Berlin', 'Europe/Vienna', 'Europe/Zurich', 'Europe/Prague', 'Europe/Copenhagen', 'Europe/Warsaw', 'Europe/Rome', 'Europe/Stockholm', 'Europe/Oslo'], lat: 52.52, lon: 13.4 },
  { id: 'helsinki', name: 'Helsinki', tz: ['Europe/Helsinki', 'Europe/Kyiv', 'Europe/Kiev', 'Europe/Riga', 'Europe/Tallinn', 'Europe/Vilnius', 'Europe/Athens', 'Europe/Bucharest'], lat: 60.17, lon: 24.94 },
  { id: 'istanbul', name: 'Istanbul', tz: ['Europe/Istanbul', 'Europe/Moscow'], lat: 41.01, lon: 28.98 },
  { id: 'dubai', name: 'Dubai', tz: ['Asia/Dubai', 'Asia/Riyadh', 'Asia/Qatar'], lat: 25.2, lon: 55.27 },
  { id: 'mumbai', name: 'Mumbai', tz: ['Asia/Kolkata', 'Asia/Calcutta', 'Asia/Karachi', 'Asia/Dhaka', 'Asia/Colombo'], lat: 19.08, lon: 72.88 },
  { id: 'singapore', name: 'Singapore', tz: ['Asia/Singapore', 'Asia/Kuala_Lumpur', 'Asia/Jakarta', 'Asia/Bangkok', 'Asia/Manila', 'Asia/Ho_Chi_Minh'], lat: 1.35, lon: 103.82 },
  { id: 'shanghai', name: 'Shanghai', tz: ['Asia/Shanghai', 'Asia/Hong_Kong', 'Asia/Taipei'], lat: 31.23, lon: 121.47 },
  { id: 'tokyo', name: 'Tokyo', tz: ['Asia/Tokyo', 'Asia/Seoul'], lat: 35.68, lon: 139.69 },
  { id: 'sydney', name: 'Sydney', tz: ['Australia/Sydney', 'Australia/Melbourne', 'Australia/Brisbane', 'Australia/Hobart'], lat: -33.87, lon: 151.21 },
  { id: 'auckland', name: 'Auckland', tz: ['Pacific/Auckland'], lat: -36.85, lon: 174.76 },
  { id: 'sao-paulo', name: 'São Paulo', tz: ['America/Sao_Paulo', 'America/Argentina/Buenos_Aires', 'America/Montevideo'], lat: -23.55, lon: -46.63 },
  { id: 'mexico-city', name: 'Mexico City', tz: ['America/Mexico_City', 'America/Bogota', 'America/Lima'], lat: 19.43, lon: -99.13 },
  { id: 'new-york', name: 'New York', tz: ['America/New_York', 'America/Toronto', 'America/Detroit', 'America/Montreal'], lat: 40.71, lon: -74.0 },
  { id: 'chicago', name: 'Chicago', tz: ['America/Chicago', 'America/Winnipeg'], lat: 41.88, lon: -87.63 },
  { id: 'denver', name: 'Denver', tz: ['America/Denver', 'America/Phoenix', 'America/Edmonton'], lat: 39.74, lon: -104.99 },
  { id: 'los-angeles', name: 'Los Angeles', tz: ['America/Los_Angeles', 'America/Vancouver'], lat: 34.05, lon: -118.24 },
];

export function guessPlace() {
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* old browser */ }
  const hit = PLACES.find((p) => p.tz.includes(tz));
  if (hit) return hit;
  // Fall back to the place whose longitude best matches the UTC offset.
  const offsetHours = -new Date().getTimezoneOffset() / 60;
  let best = PLACES[0];
  for (const p of PLACES) {
    if (Math.abs(p.lon / 15 - offsetHours) < Math.abs(best.lon / 15 - offsetHours)) best = p;
  }
  return best;
}

const rad = Math.PI / 180;

// Returns { rise, set } as local clock hours for the given calendar date,
// or { rise: null, polar: 'day' | 'night' } when the sun never crosses the horizon.
export function sunTimes(year, month, day, place) {
  const date = new Date(year, month, day, 12);
  const start = new Date(year, 0, 0, 12);
  const n = Math.round((date - start) / 864e5);
  const decl = 23.44 * Math.sin((2 * Math.PI * (284 + n)) / 365) * rad;
  const lat = place.lat * rad;
  // -0.833 degrees: refraction plus the sun's radius
  const cosW = (Math.sin(-0.833 * rad) - Math.sin(lat) * Math.sin(decl)) / (Math.cos(lat) * Math.cos(decl));
  if (cosW > 1) return { rise: null, set: null, polar: 'night' };
  if (cosW < -1) return { rise: null, set: null, polar: 'day' };
  const halfDay = Math.acos(cosW) / rad / 15;
  const B = (2 * Math.PI * (n - 81)) / 364;
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); // minutes
  // Offset from the browser's own zone for that date, so daylight saving is included.
  const utcOffset = -date.getTimezoneOffset() / 60;
  const noon = 12 + (utcOffset * 15 - place.lon) / 15 - eot / 60;
  return { rise: noon - halfDay, set: noon + halfDay, polar: null };
}

export function isDark(hours, sun) {
  if (sun.polar) return sun.polar === 'night';
  return hours < sun.rise || hours >= sun.set;
}
