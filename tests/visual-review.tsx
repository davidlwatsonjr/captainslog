// Test-only entry; never included in the production build.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import DailyReview from '../src/review';
import { defaultSettings } from '../src/domain';
import '../src/style.css';

const service = {
  calendars: async () => [
    { id: 'primary', name: 'Log' },
    { id: 'shared', name: 'Shared calendar with a deliberately long name' },
  ],
  events: async () => [{
    id: 'sample-entry', summary: 'Completed a maintenance project',
    start: { dateTime: '2026-01-14T22:30:00Z' }, end: { dateTime: '2026-01-15T00:30:00Z' },
    location: 'Workshop', description: 'Synthetic notes for the visual review.',
  }],
  connect: async () => { throw Error('Unexpected connection request'); },
};
createRoot(document.getElementById('root')!).render(
  <MemoryRouter initialEntries={['/review?day=2026-01-15']}>
    <DailyReview settings={defaultSettings} service={service}/>
  </MemoryRouter>
);
