import assert from 'node:assert/strict';
import AxeBuilder from '@axe-core/playwright';
import { visualAudit, chevronGeometry } from './visual-runner.mjs';

await visualAudit(async ({ page, origin, capture }) => {
  await page.goto(origin + '/tests/visual-review.html');
  const calendar = page.getByRole('combobox', { name: 'Calendar' });
  const icon = page.locator('.select-field .select-chevron');
  const entry = page.getByRole('button', { name: /Completed a maintenance project/ });
  await entry.waitFor();
  await chevronGeometry(calendar, icon);
  assert.equal(await calendar.inputValue(), 'primary');
  await calendar.focus();
  await calendar.press('End');
  assert.equal(await calendar.inputValue(), 'shared');
  await entry.waitFor();
  await chevronGeometry(calendar, icon);
  await capture('daily-review');
  const audit = async () => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
    assert.deepEqual(violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) })), []);
  };
  await audit();
  await entry.click();
  await page.getByRole('dialog', { name: 'Completed a maintenance project' }).waitFor();
  await capture('entry-detail');
  await audit();
  await page.keyboard.press('Escape');
  assert.ok(await entry.evaluate(el => el === document.activeElement));
  // Baseline captures compare appearance, not behavior added in the candidate.
  if (process.env.VISUAL_BASELINE === '1') return;
  const counts = () => page.evaluate(() => ({
    events: window.reviewFixture.calls.length, calendars: window.reviewFixture.calendarCalls,
  }));
  const before = await counts();
  const returnToReview = () => page.evaluate(() => {
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await returnToReview();
  assert.deepEqual(await counts(), before, 'ordinary focus does not refresh');
  await entry.click();
  const openCalendar = async () => {
    const link = page.getByRole('link', { name: 'Open in Google Calendar' });
    // Exercise the real click handler without navigating to a remote service.
    await link.evaluate(el => el.addEventListener('click', e => e.preventDefault(), { once: true }));
    await link.click();
  };
  await openCalendar();
  await page.evaluate(() => {
    const fixture = window.reviewFixture;
    fixture.events = [{ ...fixture.events[0], summary: 'Updated in Calendar', description: 'New notes' }];
  });
  await returnToReview();
  await page.getByRole('dialog', { name: 'Updated in Calendar' }).waitFor();
  await page.getByText('New notes', { exact: true }).waitFor();
  assert.deepEqual(await counts(), { events: before.events + 1, calendars: before.calendars });
  assert.equal(await calendar.inputValue(), 'shared');
  assert.equal(await page.getByLabel('Date', { exact: true }).inputValue(), '2026-01-15');
  await returnToReview();
  assert.equal((await counts()).events, before.events + 1, 'return consumed once');
  await openCalendar();
  await page.evaluate(() => { window.reviewFixture.fail = true; });
  await returnToReview();
  await page.getByText('Could not refresh this entry.', { exact: false }).waitFor();
  await page.getByRole('dialog', { name: 'Updated in Calendar' }).waitFor();
  await openCalendar();
  await page.evaluate(() => {
    window.reviewFixture.fail = false;
    window.reviewFixture.events = [];
    const original = Object.getOwnPropertyDescriptor(document, 'visibilityState');
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
    if (original) Object.defineProperty(document, 'visibilityState', original);
    else delete document.visibilityState;
    window.dispatchEvent(new Event('focus'));
  });
  await page.getByText('No entries for this day').waitFor();
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal((await counts()).events, before.events + 3);
  assert.equal(await calendar.inputValue(), 'shared');
}, { dist: 'visual-fixture' });
