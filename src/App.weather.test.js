import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

const NOW = Date.parse('2026-07-06T12:00:00Z');
const utc = (iso) => Date.parse(iso) / 1000;

const slot = (iso, temp, max, min, pop, description, icon) => ({
    dt: utc(iso),
    main: { temp, temp_max: max, temp_min: min },
    weather: [{ description, icon }],
    pop,
});

// OpenWeatherMap's free forecast endpoint returns 3-hour steps. Index 8 is
// 15:00 tomorrow, so it must not be mistaken for a summary of the whole day.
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

const current = {
    weather: [{ description: 'clouds', icon: '03d' }],
    main: { temp: 293.15, temp_max: 295.15, temp_min: 291.15 },
};

describe('App weather: tomorrow overall', () => {
    let dateSpy;
    beforeEach(() => {
        dateSpy = jest.spyOn(Date, 'now').mockReturnValue(NOW);
        global.fetch = jest.fn((url) => Promise.resolve({
            ok: true,
            json: () => Promise.resolve(url.includes('/forecast?') ? forecast : current),
        }));
    });
    afterEach(() => {
        dateSpy.mockRestore();
        jest.restoreAllMocks();
        delete global.fetch;
    });

    test('renders whole-day stats for local tomorrow instead of one 3-hour slot', async () => {
        const { unmount } = render(
            <App settings={{ weatherLocation: 'Testville', quickLinks: [], diaryEnabled: false }} openSettings={() => {}} />
        );
        expect(await screen.findByText('light rain')).toBeInTheDocument();
        expect(screen.getByText(/Average:/)).toHaveTextContent('Average: 70 °F');
        // Today's block comes first; the second match is tomorrow's.
        expect(screen.getAllByText(/High:/)[1]).toHaveTextContent('High: 84 °F');
        expect(screen.getAllByText(/Low:/)[1]).toHaveTextContent('Low: 59 °F');
        expect(screen.getAllByText(/Precipitation:/)[1]).toHaveTextContent('Precipitation: 60%');
        unmount();
    });
});
