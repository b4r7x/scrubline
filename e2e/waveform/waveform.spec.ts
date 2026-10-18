import { expect, test } from '@playwright/test';

// Each way of putting the waveform in a page draws the same picture: the 6 s sine of the separate
// fixture as a flat band across 640 px, and the playhead of a <video> at 3 s just short of the middle.
// A <video> without a source keeps the currentTime it's given, so none has to be loaded.
const url = '/sine/separate/master.m3u8';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    document.body.innerHTML = '<video id="player"></video><div id="waveform" style="width: 640px"></div>';
    document.querySelector('video')!.currentTime = 3;
  });
});

test('createWaveform draws the sine with the playhead at the media time', async ({ page }) => {
  await page.evaluate(
    async ({ scrubline, url }) => {
      const { createWaveform }: typeof import('scrubline') = await import(scrubline);
      const container = document.querySelector<HTMLElement>('#waveform')!;
      const media = document.querySelector('video')!;
      await createWaveform({ container, media, url }).done;
    },
    { scrubline: '/@id/scrubline', url },
  );

  await expect(page.locator('#waveform canvas')).toHaveScreenshot('sine.png');
});

test('<scrubline-waveform> draws the same', async ({ page }) => {
  await page.evaluate(
    async ({ element, url }) => {
      await import(element);
      document.querySelector('#waveform')!.innerHTML = `<scrubline-waveform src="${url}" for="player"></scrubline-waveform>`;
    },
    { element: '/@id/scrubline/element', url },
  );

  await expect(page.locator('#waveform canvas')).toHaveScreenshot('sine.png');
});

// As when a framework creates the element first and sets its properties after.
test('<scrubline-waveform> draws once src and for are set after it is in the page', async ({ page }) => {
  await page.evaluate(
    async ({ element, url }) => {
      await import(element);
      const waveform = document.createElement('scrubline-waveform') as HTMLElement & { src: string; htmlFor: string };
      document.querySelector('#waveform')!.append(waveform);
      waveform.htmlFor = 'player';
      waveform.src = url;
    },
    { element: '/@id/scrubline/element', url },
  );

  await expect(page.locator('#waveform canvas')).toHaveScreenshot('sine.png');
});

test('<scrubline-waveform> finds the <video> next to it in a shadow root', async ({ page }) => {
  await page.evaluate(
    async ({ element, url }) => {
      await import(element);
      const root = document.querySelector('#waveform')!.attachShadow({ mode: 'open' });
      root.innerHTML = `<video id="inner"></video><scrubline-waveform src="${url}" for="inner"></scrubline-waveform>`;
      root.querySelector('video')!.currentTime = 3;
    },
    { element: '/@id/scrubline/element', url },
  );

  await expect(page.locator('#waveform canvas')).toHaveScreenshot('sine.png');
});

test('<Waveform> from scrubline/react draws the same', async ({ page }) => {
  await page.evaluate(
    async ({ modules, url }) => {
      // React is CommonJS, so imported by URL it comes as the default export.
      const { createElement }: typeof import('react') = (await import(modules.react)).default;
      const { createRoot }: typeof import('react-dom/client') = (await import(modules.reactDom)).default;
      const { Waveform }: typeof import('scrubline/react') = await import(modules.scrubline);
      const media = document.querySelector('video')!;
      createRoot(document.querySelector('#waveform')!).render(createElement(Waveform, { url, media }));
    },
    {
      modules: { react: '/@id/react', reactDom: '/@id/react-dom/client', scrubline: '/@id/scrubline/react' },
      url,
    },
  );

  await expect(page.locator('#waveform canvas')).toHaveScreenshot('sine.png');
});
