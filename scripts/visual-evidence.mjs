import assert from 'node:assert/strict';
import AxeBuilder from '@axe-core/playwright';
import { visualAudit, chevronGeometry } from './visual-runner.mjs';

await visualAudit(async ({ page, origin, capture }) => {
  if (process.env.VISUAL_BASELINE !== '1') await page.clock.install({ time: new Date('2026-01-15T12:00:00Z') });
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
  for (const method of ['icon','footer','backdrop','back']) {
    await entry.click();
    const modal=page.getByRole('dialog',{name:'Completed a maintenance project'});
    await modal.waitFor();
    if(method==='icon') await modal.getByRole('button',{name:'Close entry'}).click();
    else if(method==='footer') await modal.getByRole('button',{name:'Close',exact:true}).click();
    else if(method==='back'){const url=page.url();await page.goBack();assert.equal(page.url(),url);}
    else await page.mouse.click(2,2);
    await modal.waitFor({state:'hidden'});
    await page.waitForFunction(()=>!history.state?.__dwatsonModalHistory);
    assert.ok(await entry.evaluate(el => el === document.activeElement));
  }
  const counts = () => page.evaluate(() => ({
    events: window.reviewFixture.calls.length, calendars: window.reviewFixture.calendarCalls,
  }));
  const before = await counts();
  const foreground = () => page.evaluate(() => {
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
  });
  const awayAndReturn = () => page.evaluate(() => {
    const original = Object.getOwnPropertyDescriptor(document, 'visibilityState');
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
    if (original) Object.defineProperty(document, 'visibilityState', original);
    else delete document.visibilityState;
    window.dispatchEvent(new Event('focus'));
  });
  await entry.click();
  const link = page.getByRole('link', { name: 'Open in Google Calendar' });
  await link.evaluate(el => el.addEventListener('click', e => e.preventDefault(), { once: true }));
  await link.click();
  // Android can report focus/visible on return without a prior blur or hidden signal.
  await page.evaluate(() => {
    const fixture = window.reviewFixture;
    fixture.events = [
      { ...fixture.events[0], summary: 'Updated in Calendar', description: 'New notes' },
      { ...fixture.events[0], id: 'other', summary: 'Another Calendar event' },
    ];
  });
  await foreground();
  await page.getByRole('dialog', { name: 'Updated in Calendar' }).waitFor();
  await page.getByText('New notes', { exact: true }).waitFor();
  assert.deepEqual(await counts(), { events: before.events + 1, calendars: before.calendars });
  assert.equal(await calendar.inputValue(), 'shared');
  assert.equal(await page.getByLabel('Date', { exact: true }).inputValue(), '2026-01-15');
  // Distinct later foreground signals must not be discarded, even if they
  // follow another return within the previous 750ms cooldown.
  await page.evaluate(() => { const fixture = window.reviewFixture; fixture.events = [{ ...fixture.events[0], description: 'Rapid return edit' }, fixture.events[1]]; });
  await foreground();
  await page.getByText('Rapid return edit', { exact: true }).waitFor();
  assert.equal((await counts()).events, before.events + 2);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Another Calendar event/ }).waitFor();
  await page.getByRole('button', { name: /Updated in Calendar/ }).click();
  // Another return without clicking the Calendar link again: full-list revalidation.
  await page.evaluate(() => {
    const fixture = window.reviewFixture;
    fixture.events = [{ ...fixture.events[0], description: 'Second edit' }];
  });
  await awayAndReturn();
  await page.getByText('Second edit', { exact: true }).waitFor();
  assert.equal((await counts()).events, before.events + 3);
  await page.evaluate(() => { window.reviewFixture.fail = true; });
  await awayAndReturn();
  await page.getByText('Could not refresh this entry.', { exact: false }).waitFor();
  await page.getByRole('dialog', { name: 'Updated in Calendar' }).waitFor();
  await page.evaluate(() => {
    const fixture = window.reviewFixture;
    fixture.fail = false;
    fixture.events = [{ ...fixture.events[0], id: 'replacement', summary: 'Replacement event' }];
  });
  await awayAndReturn();
  await page.getByRole('button', { name: /Replacement event/ }).waitFor();
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal(await page.getByRole('button', { name: /Updated in Calendar|Another Calendar event/ }).count(), 0);
  assert.equal((await counts()).events, before.events + 5);
  assert.equal(await calendar.inputValue(), 'shared');
  // An entirely missing lifecycle signal still gets a bounded foreground refresh,
  // but the interval never reads Calendar while hidden.
  await page.evaluate(() => Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' }));
  await page.clock.fastForward(31_000);
  assert.equal((await counts()).events, before.events + 5);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    const fixture = window.reviewFixture;
    fixture.events = [{ ...fixture.events[0], summary: 'Fallback refresh' }];
  });
  await page.clock.fastForward(31_000);
  await page.getByRole('button', { name: /Fallback refresh/ }).waitFor();
  assert.equal((await counts()).events, before.events + 6);
  await page.evaluate(() => { delete document.visibilityState; });

  // Calendar may return the pre-delete event immediately after the app resumes.
  // It disappears on a subsequent snapshot even without another lifecycle signal.
  await page.getByRole('button', { name: /Fallback refresh/ }).click();
  const beforeDelete = (await counts()).events;
  await awayAndReturn();
  await page.waitForFunction(n => window.reviewFixture.calls.length > n, beforeDelete);
  await page.getByRole('dialog', { name: 'Fallback refresh' }).waitFor();
  await page.evaluate(() => {
    const fixture = window.reviewFixture;
    fixture.events = [{ ...fixture.events[0], id: 'remaining', summary: 'Remaining event' }];
  });
  await page.clock.fastForward(2_100);
  await page.waitForFunction(n => window.reviewFixture.calls.length === n + 2, beforeDelete, { timeout: 500 });
  await page.getByRole('button', { name: /Remaining event/ }).waitFor();
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal(await page.getByRole('button', { name: /Fallback refresh/ }).count(), 0);
  // Deleting the last entry must also close the modal, not render stale details.
  await page.getByRole('button', { name: /Remaining event/ }).click();
  await page.evaluate(() => { window.reviewFixture.events = []; });
  await foreground();
  await page.getByText('No entries for this day').waitFor();
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal(await calendar.inputValue(), 'shared');
  assert.equal(await page.getByLabel('Date', { exact: true }).inputValue(), '2026-01-15');
  assert.ok(await page.getByRole('button', { name: 'Refresh' }).evaluate(el => el === document.activeElement));

}, { dist: 'visual-fixture' });

if (process.env.VISUAL_BASELINE !== '1') {
  await visualAudit(async ({page, origin, capture, width}) => {
    await page.goto(origin + '/');
    const footer = page.getByRole('contentinfo');
    const identity = footer.locator('.footer-identity');
    const policy = footer.getByRole('link', {name:'Privacy Policy', exact:true});
    const signature = footer.getByRole('link', {name:'David Watson', exact:true});
    await identity.waitFor({state:'visible'});
    assert.equal(await identity.locator('[data-build]').count(), 1);
    assert.deepEqual(await footer.getByRole('link').allTextContents(), ['Privacy Policy','David Watson']);
    assert.equal(await policy.getAttribute('href'), '/privacy/');
    assert.equal(await page.locator('a[href="/privacy/"]').count(), 1);
    assert.equal(await signature.getAttribute('href'), 'https://davidlwatsonjr.com/');
    const [box,p,s] = await Promise.all([identity.boundingBox(),policy.boundingBox(),signature.boundingBox()]);
    assert.ok(box && p && s && p.height >= 44 && s.height >= 44);
    assert.ok(p.x + p.width <= s.x + 1 && Math.abs(p.y-s.y) <= 2);
    assert.ok(width === 320 ? box.y + box.height <= p.y + 1 : Math.abs(box.y + box.height/2 - p.y - p.height/2) <= 2);
    await policy.focus();
    await page.keyboard.press('Tab');
    assert.ok(await signature.evaluate(el => el === document.activeElement));
    const report = await new AxeBuilder({page}).include('.portfolio-footer').withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
    assert.deepEqual(report.violations.map(v => v.id), []);
    await capture('app-footer');
  }, { outputSubdir: 'footer' });
}
