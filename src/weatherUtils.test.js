import { kToF, getTomorrowForecast } from './weatherUtils';

const NOW = Date.parse('2026-07-06T12:00:00Z');
const utc = (iso) => Date.parse(iso) / 1000;

const slot = (iso, temp, max, min, pop, description, icon) => ({
    dt: utc(iso),
    main: { temp, temp_max: max, temp_min: min },
    weather: [{ description, icon }],
    pop,
});

describe('weatherUtils', () => {
    test('kToF converts Kelvin and rounds to whole Fahrenheit degrees', () => {
        expect(kToF(273.15)).toBe(32);
        expect(kToF(293.15)).toBe(68);
        expect(kToF(294)).toBe(70);
        expect(kToF(302)).toBe(84);
        expect(kToF(288)).toBe(59);
    });

    test('summarizes every forecast slot on local tomorrow, not just one 3-hour slot', () => {
        // OpenWeatherMap's free forecast endpoint returns 3-hour steps. Index 8
        // below is 15:00 tomorrow, which is what the old code displayed.
        const forecast = {
            city: { timezone: 0 },
            list: [
                slot('2026-07-06T15:00:00Z', 293, 294, 292, 0.1, 'clouds', '03d'),
                slot('2026-07-06T18:00:00Z', 292, 293, 291, 0.1, 'clouds', '03d'),
                slot('2026-07-06T21:00:00Z', 291, 292, 290, 0.1, 'clouds', '03d'),
                slot('2026-07-07T00:00:00Z', 290, 291, 289, 0.1, 'clear sky', '01n'),
                slot('2026-07-07T03:00:00Z', 289, 290, 288, 0.1, 'few clouds', '02n'),
                slot('2026-07-07T06:00:00Z', 291, 293, 289, 0.2, 'light rain', '10n'),
                slot('2026-07-07T09:00:00Z', 295, 297, 293, 0.3, 'scattered clouds', '03d'),
                slot('2026-07-07T12:00:00Z', 300, 302, 298, 0.4, 'light rain', '10d'),
                slot('2026-07-07T15:00:00Z', 299, 301, 297, 0.2, 'clear sky', '01d'),
                slot('2026-07-07T18:00:00Z', 296, 298, 294, 0.5, 'light rain', '10d'),
                slot('2026-07-07T21:00:00Z', 292, 294, 291, 0.6, 'light rain', '10n'),
                slot('2026-07-08T00:00:00Z', 285, 286, 284, 0.9, 'heavy rain', '10n'),
                slot('2026-07-08T03:00:00Z', 284, 285, 283, 0.9, 'heavy rain', '10n'),
            ],
        };

        expect(getTomorrowForecast(forecast, NOW)).toEqual({
            description: 'light rain',
            averageTemp: 70,
            highTemp: 84,
            lowTemp: 59,
            precipitation: 60,
            iconCode: '10d',
        });
    });

    test('filters by the forecast city timezone rather than UTC or the host timezone', () => {
        // +05:30: at 20:00 UTC it is already 01:30 on Jul 7 locally, so
        // "tomorrow" is Jul 8 in the city and starts at 18:30 UTC on Jul 7.
        const forecast = {
            city: { timezone: 5 * 3600 + 30 * 60 },
            list: [
                slot('2026-07-07T18:00:00Z', 280, 280, 280, 0.9, 'heavy rain', '10n'),
                slot('2026-07-07T21:00:00Z', 290, 292, 288, 0.2, 'clouds', '03n'),
                slot('2026-07-08T00:00:00Z', 292, 294, 290, 0.3, 'clouds', '03n'),
                slot('2026-07-08T12:00:00Z', 300, 302, 298, 0.6, 'clouds', '03d'),
                slot('2026-07-08T18:00:00Z', 295, 298, 292, 0.4, 'clouds', '03d'),
                slot('2026-07-08T21:00:00Z', 270, 270, 270, 0.95, 'heavy rain', '10n'),
            ],
        };
        const now = Date.parse('2026-07-06T20:00:00Z');

        expect(getTomorrowForecast(forecast, now)).toEqual({
            description: 'clouds',
            averageTemp: 70,
            highTemp: 84,
            lowTemp: 59,
            precipitation: 60,
            iconCode: '03d',
        });
    });

    test('returns null when no forecast slot falls on local tomorrow', () => {
        expect(getTomorrowForecast(null, NOW)).toBeNull();
        expect(getTomorrowForecast({ city: { timezone: 0 }, list: [] }, NOW)).toBeNull();
        expect(getTomorrowForecast({
            city: { timezone: 0 },
            list: [slot('2026-07-06T15:00:00Z', 293, 294, 292, 0.1, 'clouds', '03d')],
        }, NOW)).toBeNull();
    });
});
