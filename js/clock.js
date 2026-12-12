'use strict';
// Real sun position, sunrise/sunset, moon phase, seasons and temperature.
// Sun maths is a port of the standard algorithm used by suncalc (Vladimir Agafonkin).
(function (E) {
  const rad = Math.PI / 180, dayMs = 86400000, J1970 = 2440588, J2000 = 2451545;
  const e = rad * 23.4397, J0 = 0.0009;
  const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

  const toDays = (ms) => ms / dayMs - 0.5 + J1970 - J2000;
  const fromJulian = (j) => (j + 0.5 - J1970) * dayMs;
  const meanAnom = (d) => rad * (357.5291 + 0.98560028 * d);
  const eclLong = (m) => {
    const C = rad * (1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 0.0003 * Math.sin(3 * m));
    return m + C + rad * 102.9372 + Math.PI;
  };
  const decl = (l) => Math.asin(Math.sin(e) * Math.sin(l));
  const rightAsc = (l) => Math.atan2(Math.sin(l) * Math.cos(e), Math.cos(l));
  const sidereal = (d, lw) => rad * (280.16 + 360.9856235 * d) - lw;

  function sunAltitude(ms, lat, lng) {
    const lw = rad * -lng, phi = rad * lat, d = toDays(ms);
    const l = eclLong(meanAnom(d));
    const H = sidereal(d, lw) - rightAsc(l);
    const de = decl(l);
    return Math.asin(Math.sin(phi) * Math.sin(de) + Math.cos(phi) * Math.cos(de) * Math.cos(H)) / rad;
  }

  function sunTimes(ms, lat, lng) {
    const lw = rad * -lng, phi = rad * lat, d = toDays(ms);
    const n = Math.round(d - J0 - lw / (2 * Math.PI));
    const ds = J0 + lw / (2 * Math.PI) + n;
    const m = meanAnom(ds), l = eclLong(m), de = decl(l);
    const Jnoon = J2000 + ds + 0.0053 * Math.sin(m) - 0.0069 * Math.sin(2 * l);
    const noon = fromJulian(Jnoon);
    const h0 = -0.833 * rad;
    const cosw = (Math.sin(h0) - Math.sin(phi) * Math.sin(de)) / (Math.cos(phi) * Math.cos(de));
    if (cosw > 1) return { noon, rise: null, set: null, polar: 'night' };
    if (cosw < -1) return { noon, rise: null, set: null, polar: 'day' };
    const w = Math.acos(cosw);
    const a = J0 + (w + lw) / (2 * Math.PI) + n;
    const Jset = J2000 + a + 0.0053 * Math.sin(m) - 0.0069 * Math.sin(2 * l);
    const Jrise = Jnoon - (Jset - Jnoon);
    return { noon, rise: fromJulian(Jrise), set: fromJulian(Jset), polar: null };
  }

  function moonPhase(ms) {
    const ref = Date.UTC(2000, 0, 6, 18, 14);
    let p = ((ms - ref) / dayMs / 29.530588853) % 1;
    if (p < 0) p += 1;
    return p; // 0 new, 0.5 full
  }

  let cache = null;

  function calendar(S, elapsed, ms) {
    const st = S.settings;
    const DAY = E.DAY;
    const dayIdx = Math.floor(elapsed / DAY);
    let seasonIdx, yearFrac, year, dayOfSeason;
    if (st.seasonMode === 'real') {
      const d = new Date(ms);
      const south = st.lat < 0;
      const doy = (ms - new Date(d.getFullYear(), 0, 1).getTime()) / dayMs;
      yearFrac = ((((doy - (south ? 244 : 60)) / 365.25) % 1) + 1) % 1;
      seasonIdx = Math.floor(yearFrac * 4) % 4;
      year = Math.floor(elapsed / (365 * DAY)) + 1;
      dayOfSeason = Math.floor((yearFrac * 4 - seasonIdx) * 91.3) + 1;
    } else {
      const dps = Math.max(1, st.daysPerSeason | 0);
      const yd = dps * 4;
      yearFrac = ((elapsed / DAY) % yd) / yd;
      seasonIdx = Math.floor(yearFrac * 4) % 4;
      year = Math.floor(dayIdx / yd) + 1;
      dayOfSeason = (dayIdx % dps) + 1;
    }
    return { dayIdx, seasonIdx, season: SEASONS[seasonIdx], yearFrac, year, dayOfSeason };
  }

  E.clock = {
    SEASONS, sunAltitude, sunTimes, moonPhase, calendar,

    compute(S) {
      const st = S.settings, ms = S.clockMs;
      const d = new Date(ms);
      const key = d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate();
      if (!cache || cache.key !== key || cache.lat !== st.lat || cache.lon !== st.lon) {
        const noonLocal = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime();
        const t = sunTimes(noonLocal, st.lat, st.lon);
        t.noonAlt = sunAltitude(t.noon, st.lat, st.lon);
        cache = { key, lat: st.lat, lon: st.lon, t };
      }
      const alt = sunAltitude(ms, st.lat, st.lon);
      const cal = calendar(S, S.elapsed, ms);
      const B = E.BIOMES[S.world.biome];
      const w = S.weather;
      let temp = B.baseTemp + B.amp * Math.cos(2 * Math.PI * (cal.yearFrac - 0.375));
      temp += alt > 0 ? Math.min(1, alt / 50) * 6 - 1 : -3 * Math.min(1, -alt / 12) - 1;
      temp += ({ clear: 0, cloudy: -1, rain: -2.5, storm: -4 })[w.type] || 0;
      temp += S.tempShift || 0;
      // A dry storm (summer heat) brings thunder and lightning but no rain
      const wet = (w.type === 'rain' || w.type === 'storm') && !w.dry;
      // A cyclone is always rain, however cold it gets
      const precip = wet ? ((temp <= 1 || w.forceSnow) && !w.forceRain ? 'snow' : 'rain') : null;
      const cloud = ({ clear: 0.12, cloudy: 0.6, rain: 0.85, storm: 1 })[w.type] || 0;
      // Hours since the last sunset and until the next sunrise (for bedtimes and night watch)
      let sinceSet = 0, nightLen = 12;
      const T = cache.t;
      if (T.rise && T.set) {
        nightLen = 24 - (T.set - T.rise) / 3600000;
        if (ms >= T.set) sinceSet = (ms - T.set) / 3600000;
        else if (ms < T.rise) sinceSet = (ms - (T.set - dayMs)) / 3600000;
        else sinceSet = -1;
      }
      return Object.assign(cal, {
        sinceSet, nightLen,
        ms, alt, isNight: alt < -4, light: E.smooth(-10, 8, alt),
        rise: cache.t.rise, set: cache.t.set, noon: cache.t.noon, noonAlt: cache.t.noonAlt, polar: cache.t.polar,
        temp, precip, cloud, moon: moonPhase(ms),
      });
    },

    // Short date label for a chronicle entry
    label(S, entry) {
      if (S.settings.seasonMode === 'real') {
        return new Date(entry.ms).toLocaleDateString([], { day: 'numeric', month: 'short' });
      }
      const c = calendar(S, entry.t, entry.ms);
      return `Y${c.year} ${c.season.slice(0, 3)} ${c.dayOfSeason}`;
    },
  };
})(window.EVO);
