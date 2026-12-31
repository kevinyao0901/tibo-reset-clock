const DEG = Math.PI / 180;
const J2000 = Date.UTC(2000, 0, 1, 12);

// USNO solar coordinates, approximately 1 arcminute over 1800–2200.
// https://aa.usno.navy.mil/faq/sun_approx
// For globe shading, approximate UT1 with UTC and ignore atmospheric refraction.
// Returns degrees north and east, with longitude wrapped to [-180, 180).
export function subsolar(ms) {
  const days = (ms - J2000) / 86400000;
  const anomaly = (357.529 + 0.98560028 * days) * DEG;
  const mean = 280.459 + 0.98564736 * days;
  const ecliptic = (mean + 1.915 * Math.sin(anomaly) + 0.020 * Math.sin(2 * anomaly)) * DEG;
  const tilt = (23.439 - 0.00000036 * days) * DEG;
  const sinL = Math.sin(ecliptic);
  const lat = Math.asin(Math.sin(tilt) * sinL) / DEG;
  const ascension = Math.atan2(Math.cos(tilt) * sinL, Math.cos(ecliptic)) / DEG;
  // At the subsolar meridian apparent local solar time is noon. Subtract
  // the equation of time (mean − ascension, in degrees) from mean solar noon.
  const east = -360 * (days % 1) - (mean - ascension);
  const lon = ((east + 180) % 360 + 360) % 360 - 180;
  return { lat, lon };
}

// Geometric sunrise and sunset. The same solar position drives the globe.
export function daylight(ms,city){
  if(!Number.isFinite(ms)||!Number.isFinite(city?.lat)||!Number.isFinite(city?.lon))return null;
  const sun=subsolar(ms);
  const a=city.lat*DEG,b=sun.lat*DEG;
  return Math.sin(a)*Math.sin(b)+Math.cos(a)*Math.cos(b)*Math.cos((city.lon-sun.lon)*DEG)>0;
}
