// Test-only entry; never included in the production build.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import DailyReview from '../src/review';
import { defaultSettings } from '../src/domain';
import '../src/style.css';

const original = {
  id: 'sample-entry', summary: 'Completed a maintenance project',
  start: { dateTime: '2026-01-14T22:30:00Z' }, end: { dateTime: '2026-01-15T00:30:00Z' },
  location: 'Workshop', description: 'Synthetic notes for the visual review.',
  htmlLink: 'https://calendar.google.com/calendar/event?eid=fixture',
};
const fixture = { events: [original], calls: [] as Array<{calendarId: string; bounds: unknown}>, calendarCalls: 0, fail: false };
Object.assign(window, { reviewFixture: fixture });
const service = {
  calendars: async () => { fixture.calendarCalls++; return [
    { id: 'primary', name: 'Log' },
    { id: 'shared', name: 'Shared calendar with a deliberately long name' },
  ]; },
  events: async (calendarId: string, bounds: unknown) => {
    fixture.calls.push({calendarId, bounds});
    if (fixture.fail) throw Error('Synthetic network failure');
    return fixture.events;
  },
  connect: async () => { throw Error('Unexpected connection request'); },
};
createRoot(document.getElementById('root')!).render(
  <MemoryRouter initialEntries={['/review?day=2026-01-15']}>
    <DailyReview settings={defaultSettings} service={service}/>
  </MemoryRouter>
);
