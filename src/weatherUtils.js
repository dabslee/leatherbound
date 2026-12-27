/* Weather forecast helpers (pure, no React). */

const DAY_SECONDS = 24 * 60 * 60;

export function kToF(tempK) {
    return Math.round((tempK - 273.15) * 1.8 + 32);
}

// OpenWeatherMap reports forecast `dt` in UTC seconds and `city.timezone` as
// the city's offset from UTC in seconds. Shifting the timestamp lets us read
// the city's local date/time through UTC getters, regardless of the machine's
// own timezone.
function localDate(dtSeconds, timezone) {
    return new Date((dtSeconds + timezone) * 1000).toISOString().slice(0, 10);
}

function localHour(dtSeconds, timezone) {
    return (((dtSeconds + timezone) % DAY_SECONDS) + DAY_SECONDS) % DAY_SECONDS / 3600;
}

// Use the most frequent condition as the day's description. For the icon
// (including day/night variants) and for ties, prefer the occurrence closest
// to local noon, so the summary shows daytime weather.
function representativeWeather(entries, timezone) {
    const groups = new Map();
    for (const entry of entries) {
        const weather = entry.weather && entry.weather[0];
        if (!weather) continue;
        const key = weather.description || weather.main || weather.icon || '';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push({ entry, weather });
    }

    let best = null;
    for (const occurrences of groups.values()) {
        let closest = occurrences[0];
        let closestDistance = Math.abs(localHour(closest.entry.dt, timezone) - 12);
        for (const occurrence of occurrences.slice(1)) {
            const distance = Math.abs(localHour(occurrence.entry.dt, timezone) - 12);
            if (distance < closestDistance) {
                closest = occurrence;
                closestDistance = distance;
            }
        }
        if (!best || occurrences.length > best.count ||
            (occurrences.length === best.count && closestDistance < best.distance)) {
            best = { count: occurrences.length, distance: closestDistance, weather: closest.weather };
        }
    }
    return best ? best.weather : {};
}

// Summarize the forecast entries that fall on tomorrow's date in the forecast
// city's timezone. `now` is milliseconds since the epoch (Date.now() by default).
export function getTomorrowForecast(data, now = Date.now()) {
    const list = data && Array.isArray(data.list) ? data.list : [];
    const timezone = data && data.city && Number.isFinite(data.city.timezone) ? data.city.timezone : 0;
    if (!list.length || !Number.isFinite(now)) return null;

    const tomorrow = localDate(Math.floor(now / 1000) + DAY_SECONDS, timezone);
    const entries = list.filter(entry =>
        entry && Number.isFinite(entry.dt) && entry.main &&
        localDate(entry.dt, timezone) === tomorrow
    );
    const temps = entries.map(entry => entry.main.temp).filter(Number.isFinite);
    if (!temps.length) return null;

    const highs = entries.map(entry => entry.main.temp_max).filter(Number.isFinite);
    const lows = entries.map(entry => entry.main.temp_min).filter(Number.isFinite);
    const pops = entries.map(entry => entry.pop).filter(Number.isFinite);
    const weather = representativeWeather(entries, timezone);

    return {
        description: weather.description,
        averageTemp: kToF(temps.reduce((sum, temp) => sum + temp, 0) / temps.length),
        highTemp: kToF(highs.length ? Math.max(...highs) : Math.max(...temps)),
        lowTemp: kToF(lows.length ? Math.min(...lows) : Math.min(...temps)),
        precipitation: pops.length ? Math.round(Math.max(...pops) * 100) : 0,
        iconCode: weather.icon,
    };
}
