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
}, { dist: 'visual-fixture' });
