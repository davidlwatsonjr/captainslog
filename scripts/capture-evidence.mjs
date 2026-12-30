import assert from 'node:assert/strict';
import AxeBuilder from '@axe-core/playwright';
import { visualAudit, controlBox } from './visual-runner.mjs';

process.env.VISUAL_DIR = (process.env.VISUAL_DIR || "visual-report") + "/capture";
await visualAudit(async ({page, origin, capture, width}) => {
  page.on("pageerror", error => console.error(error.message));
  const writes = () => page.evaluate(() => JSON.parse(sessionStorage.writes || '[]'));
  const audit = async () => {
    const {violations} = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
    assert.deepEqual(violations.map(v => [v.id, v.nodes.map(n => n.target)]), []);
  };
  const button = name => page.getByRole('button', {name});
  const notes = page.locator('textarea');
  const title = page.locator(".entry-title input");
  const logged = page.getByRole('heading', {name:'Logged.'});
  await page.addInitScript(() => {
    window.NDEFReader = class {
      async write(message, options) {
        if (window.nfcMode === 'blocked') throw new DOMException('', 'NotAllowedError');
        if (window.nfcMode === 'waiting') return new Promise((_, reject) => options.signal.addEventListener('abort', () => reject(new DOMException('', 'AbortError')), {once:true}));
        window.tag = [message.records[0], options.overwrite];
      }
    };
  });
  await page.goto(origin + '/log?entry=Morning+walk&notes=Green+trail');
  await notes.waitFor();
  await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA');
  assert.equal(await notes.inputValue(), 'Green trail\n\n');
  assert.ok(await notes.evaluate(e => e.selectionStart === e.value.length && e.selectionEnd === e.value.length && e.clientHeight >= 170));
  assert.ok(await notes.evaluate(e => e.getBoundingClientRect().top >= 64 && e.getBoundingClientRect().bottom <= innerHeight));
  await capture('notes');
  await audit();
  await page.keyboard.type('Pine trees');
  await page.locator('.submit-log').click();
  await logged.waitFor();
  assert.equal((await writes())[0].description, 'Green trail\n\nPine trees');
  assert.equal(page.url(), origin + '/log');
  assert.ok(await logged.evaluate(e => e === document.activeElement && getComputedStyle(e).outlineStyle === 'none'));
  await page.keyboard.press('Tab');
  assert.ok(await page.evaluate(() => document.activeElement.tagName === 'A' && getComputedStyle(document.activeElement).outlineStyle !== 'none'));
  await capture('receipt');
  await audit();
  await page.reload({waitUntil:"domcontentloaded"});
  await title.waitFor();
  assert.equal(await title.inputValue(), '');
  assert.equal((await writes()).length, 1);
  await page.goto(origin + '/');
  const trigger = button(/QR code and NFC/);
  await controlBox(trigger);
  await capture('shortcuts');
  await trigger.click();
  await page.locator('canvas').waitFor();
  assert.ok(await page.getByRole('dialog').evaluate(e => e.scrollWidth <= e.clientWidth));
  if(process.env.VISUAL_BASELINE !== '1'){
    assert.equal(await page.evaluate(() => document.activeElement.id), 'code-heading');
    assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'none');
    // The scroll container must leave room for the checkbox edge and its 6px focus ring.
    assert.ok(await page.getByRole('checkbox').evaluate(e =>
      e.getBoundingClientRect().left - e.closest('.dialog-content').getBoundingClientRect().left >= 6));
  }
  await capture('code');
  await audit();
  await button(/Write blank/).click();
  assert.deepEqual(await page.evaluate(() => window.tag), [{recordType:'url', data:origin+'/log?entry=Morning%20walk&shortcut=sample'},false]);
  await page.getByRole('checkbox').check();
  await button(/Write blank/).click();
  const url = await page.evaluate(() => window.tag[0].data);
  assert.ok(url.endsWith('&confirm=true'));
  await page.evaluate(() => window.nfcMode = 'blocked');
  await button(/Write blank/).click();
  await page.getByRole('alert').filter({hasText:/access was denied/}).waitFor();
  await button(/Copy link for NFC writer/).waitFor();
  await page.evaluate(() => window.nfcMode = 'waiting');
  await button(/Write blank/).click();
  if(process.env.VISUAL_BASELINE !== '1'){
    const dialog=page.getByRole('dialog');
    assert.ok(await dialog.getByRole('button',{name:'Close QR and NFC'}).isDisabled());
    assert.ok(await dialog.getByRole('button',{name:'Done',exact:true}).isDisabled());
    await page.keyboard.press('Escape');
    await page.mouse.click(2,2);
    assert.ok(await dialog.isVisible());
    const pendingUrl=page.url();
    await page.goBack();
    assert.equal(page.url(),pendingUrl);
    assert.ok(await dialog.isVisible(), 'Back must not interrupt a pending NFC write');
  }
  await button(/Cancel write/).click();
  await page.getByText('NFC write cancelled.').waitFor();
  assert.equal(await page.getByRole('alert').count(), 0);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({state:'hidden'});
  assert.ok(await trigger.evaluate(e => e === document.activeElement));
  if(process.env.VISUAL_BASELINE !== '1'){
    for(const method of ['icon','footer','backdrop','back']){
      await trigger.click();
      const dialog=page.getByRole('dialog');
      await dialog.waitFor();
      if(method==='icon') await dialog.getByRole('button',{name:'Close QR and NFC'}).click();
      else if(method==='footer') await dialog.getByRole('button',{name:'Done',exact:true}).click();
      else if(method==='back'){const url=page.url();await page.goBack();assert.equal(page.url(),url);}
      else await page.mouse.click(2,2);
      await dialog.waitFor({state:'hidden'});
      await page.waitForFunction(()=>!history.state?.__dwatsonModalHistory);
      assert.ok(await trigger.evaluate(e=>e===document.activeElement));
    }
  }
  await page.goto(url);
  await logged.waitFor();
  await page.reload({waitUntil:"domcontentloaded"});
  await title.waitFor();
  assert.equal(await title.inputValue(), '');
  await page.goBack();
  await trigger.waitFor();
  await page.goForward();
  await title.waitFor();
  assert.equal((await writes()).length, 2);
  await page.goto(origin + '/log?entry=Field+notes&notes=' + 'Line%0A'.repeat(30));
  await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA');
  assert.ok(await notes.evaluate(e => e.scrollTop > 0 && e.scrollHeight - e.clientHeight - e.scrollTop <= 1));
  // Simulate a keyboard changing the available viewport after focus, with and without notes.
  const originalViewport = page.viewportSize();
  for (const query of ['', '&notes=Existing+notes']) {
    await page.setViewportSize(originalViewport);
    await page.goto(origin + '/log?entry=Keyboard+test' + query);
    await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA');
    await page.setViewportSize({width: originalViewport.width, height: 360});
    await page.waitForFunction(() => {
      const field = document.querySelector('textarea').getBoundingClientRect();
      const button = document.querySelector('.submit-log').getBoundingClientRect();
      return field.top >= 64 && field.bottom <= innerHeight && button.bottom <= innerHeight;
    });
    assert.equal(await notes.inputValue(), query ? 'Existing notes\n\n' : '');
    assert.ok(await notes.evaluate(e => document.activeElement === e && e.selectionEnd === e.value.length));
    await title.focus();
    await page.setViewportSize({width: originalViewport.width, height: 340});
    assert.ok(await title.evaluate(e => document.activeElement === e));
  }
  await page.setViewportSize(originalViewport);
  assert.equal((await writes()).length, 2);
  // Use an actual POST navigation through the narrowly scoped share worker.
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration('/share/'))?.active);
  await page.evaluate(() => {
    const form = document.createElement('form');
    form.method = 'post';
    form.action = '/share/';
    for (const [name,value] of Object.entries({title:'Article', text:'Review', url:'https://example.org/?confirm=true', confirm:'true', entry:'Unsafe'})) {
      const field = document.createElement('input');
      field.name = name;
      field.value = value;
      form.append(field);
    }
    document.body.append(form);
    form.submit();
  });
  await page.waitForFunction(() => document.querySelector('textarea')?.value.startsWith('Review'));
  assert.equal(await title.inputValue(), 'Article');
  assert.equal(await notes.inputValue(), 'Review\n\nhttps://example.org/?confirm=true\n\n');
  assert.equal(page.url(), origin + '/log');
  assert.equal((await writes()).length, 2);

  // The footer must identify the running JS, not a newer fetched manifest.
  const footerVersion = page.locator('footer .release-version');
  const running = await page.evaluate(async () => await (await fetch('/version.json')).json());
  assert.equal(await footerVersion.getAttribute('data-build'), running.build);
  assert.equal(await footerVersion.getAttribute('data-release'), running.version);
  assert.equal(await page.getByRole('complementary', {name:'App update'}).count(), 0);
  let published = { version: running.version, build:'a'.repeat(40) };
  await page.route('**/version.json?*', route => route.fulfill({json: published}));
  const notice = page.getByRole('complementary', {name:'App update'});
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await notice.getByText('Update available').waitFor();
  assert.equal(await footerVersion.getAttribute('data-build'), running.build);
  assert.equal(await title.inputValue(), 'Article');
  assert.deepEqual(await notice.getByRole('button').allTextContents(), ["What's New", 'Later', 'Update now']);
  const later = await notice.getByRole('button', {name:'Later'}).boundingBox();
  const updateNow = await notice.getByRole('button', {name:'Update now'}).boundingBox();
  assert.ok(later && updateNow && later.x + later.width <= updateNow.x && Math.abs(later.y - updateNow.y) <= 1, 'primary action sits to the right of Later');
  await capture('update-notice');
  await audit();
  await notice.getByRole('button', {name:'Later'}).click();
  assert.equal(await notice.count(), 0);
  // A subsequent different build must re-notify even with the same version.
  published = { version: running.version, build:'b'.repeat(40) };
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await notice.getByText('v' + running.version).waitFor();
  published = running;
  await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}), notice.getByRole('button', {name:'Update now'}).click()]);
  await footerVersion.waitFor();
  assert.equal(await footerVersion.getAttribute('data-build'), running.build);
  assert.equal((await writes()).length, 2);
}, {dist:'capture-fixture', serviceWorkers:'allow'});

// Destructive actions: every dismissal is safe, and confirming requests exactly one action.
if (process.env.VISUAL_BASELINE !== '1') await visualAudit(async ({page, origin, capture}) => {
  page.on('dialog', () => { throw Error('Native browser dialogs must not be used'); });
  const removed = () => page.evaluate(() => JSON.parse(sessionStorage.removed || '[]'));
  const expected = [];
  for (const [path, trigger, title, confirm, actions] of [
    ['/', 'Delete Morning walk', 'Delete this shortcut?', 'Delete shortcut', ['shortcut:sample']],
    ['/settings', 'Disconnect Google Calendar', 'Disconnect Google Calendar?', 'Disconnect', ['connection']],
    ['/settings', 'Delete account', 'Permanently delete your account?', 'Delete account', ['account', 'sign-out']],
  ]) {
    await page.goto(origin + path);
    await page.getByRole('main').getByRole('button', {name: trigger, exact: true}).waitFor();
    assert.equal(await page.locator('a[href="/privacy/"]').count(), 1);
    const button = page.getByRole('main').getByRole('button', {name: trigger, exact: true});
    const question = page.getByRole('dialog', {name: title});
    for (const dismiss of [
      () => question.getByRole('button', {name: 'Cancel', exact: true}).click(),
      () => question.getByRole('button', {name: 'Close confirmation'}).click(),
      () => page.keyboard.press('Escape'),
      () => page.mouse.click(2, 2),
      () => page.goBack(),
    ]) {
      await button.click();
      await question.waitFor();
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Cancel');
      await dismiss();
      await question.waitFor({state: 'detached'});
      assert.equal(page.url(), origin + path);
      assert.ok(await button.evaluate(e => e === document.activeElement));
      await page.waitForFunction(() => !history.state?.__dwatsonModalHistory);
    }
    assert.deepEqual(await removed(), expected);
    await button.click();
    await question.waitFor();
    await capture('confirm-' + actions[0].replace(':', '-'));
    const {violations} = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
    assert.deepEqual(violations.map(v => [v.id, v.nodes.map(n => n.target)]), []);
    await question.getByRole('button', {name: confirm, exact: true}).click();
    await question.waitFor({state: 'detached'});
    expected.push(...actions);
    await page.waitForFunction(n => JSON.parse(sessionStorage.removed || '[]').length >= n, expected.length);
    assert.deepEqual(await removed(), expected);
  }
}, {dist:'capture-fixture'});

