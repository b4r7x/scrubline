import { expect, test } from '@playwright/test';

// Each way of putting the waveform in a page draws the same picture: the 6 s sine of the separate
// fixture as a flat band across 640 px, and the playhead of a <video> at 3 s just short of the middle.
// A <video> without a source keeps the currentTime it's given, so none has to be loaded.
const url = '/sine/separate/master.m3u8';
// Not a stream, so it can't be read.
const missing = '/missing/master.m3u8';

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
      const waveform = createWaveform({ container, media, url });
      await new Promise((resolve) => waveform.addEventListener('load', resolve));
    },
    { scrubline: '/@id/scrubline', url },
  );

  await expect(page.locator('#waveform canvas')).toHaveScreenshot('sine.png');
});

test('createWaveform fires error for a stream it cannot read, and reports it when nobody handles it', async ({
  page,
}) => {
  const result = await page.evaluate(
    async ({ scrubline, url }) => {
      const { createWaveform }: typeof import('scrubline') = await import(scrubline);
      const reported = new Promise<unknown>((resolve) =>
        window.addEventListener('error', (event) => resolve(event.error)),
      );
      const container = document.querySelector<HTMLElement>('#waveform')!;
      const media = document.querySelector('video')!;
      const waveform = createWaveform({ container, media, url });
      const fired = await new Promise<unknown>((resolve) =>
        waveform.addEventListener('error', (event) => resolve(event.error)),
      );
      return { fired: fired instanceof Error, reported: (await reported) === fired };
    },
    { scrubline: '/@id/scrubline', url: missing },
  );

  expect(result).toEqual({ fired: true, reported: true });
});

test('<scrubline-waveform> draws the same', async ({ page }) => {
  await page.evaluate(
    async ({ element, url }) => {
      await import(element);
      document.querySelector('#waveform')!.innerHTML = `<scrubline-waveform src="${url}" for="player"></scrubline-waveform>`;
      const waveform = document.querySelector('scrubline-waveform')!;
      await new Promise((resolve) => waveform.addEventListener('load', resolve));
    },
    { element: '/@id/scrubline/element', url },
  );

  await expect(page.locator('#waveform canvas')).toHaveScreenshot('sine.png');
});

// As when a framework sets them before the app has loaded scrubline/element. Set then, they'd
// hide the setters, and the change after it's defined wouldn't draw anything.
test('<scrubline-waveform> follows src and for set before it is defined', async ({ page }) => {
  await page.evaluate(
    async ({ element, url, missing }) => {
      const waveform = document.createElement('scrubline-waveform');
      waveform.htmlFor = 'player';
      waveform.src = missing;
      document.querySelector('#waveform')!.append(waveform);
      await import(element);
      waveform.src = url;
    },
    { element: '/@id/scrubline/element', url, missing },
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

test('<scrubline-waveform> fires error for a stream it cannot read, and reports it and a wrong for when nobody handles them', async ({
  page,
}) => {
  const result = await page.evaluate(
    async ({ element, url, missing }) => {
      await import(element);
      const noMedia = document.createElement('scrubline-waveform');
      noMedia.src = url;
      noMedia.htmlFor = 'nothing';
      const noStream = document.createElement('scrubline-waveform');
      noStream.src = missing;
      noStream.htmlFor = 'player';
      const reported: string[] = [];
      const bothReported = new Promise<void>((resolve) =>
        window.addEventListener('error', (event) => {
          reported.push(event.error.message);
          if (reported.length === 2) {
            resolve();
          }
        }),
      );
      const fired = new Promise<unknown>((resolve) =>
        noStream.addEventListener('error', (event) => resolve(event.error)),
      );
      document.querySelector('#waveform')!.append(noMedia, noStream);
      await bothReported;
      return { fired: (await fired) instanceof Error, reported };
    },
    { element: '/@id/scrubline/element', url, missing },
  );

  expect(result).toEqual({
    fired: true,
    reported: [expect.stringContaining('for="nothing"'), expect.stringContaining('unsupported')],
  });
});

test('<Waveform> from scrubline/react draws the same', async ({ page }) => {
  await page.evaluate(
    async ({ modules, url }) => {
      // React is CommonJS, so imported by URL it comes as the default export.
      const { createElement }: typeof import('react') = (await import(modules.react)).default;
      const { createRoot }: typeof import('react-dom/client') = (await import(modules.reactDom)).default;
      const { Waveform }: typeof import('scrubline/react') = await import(modules.scrubline);
      const media = document.querySelector('video')!;
      await new Promise<void>((resolve) =>
        createRoot(document.querySelector('#waveform')!).render(createElement(Waveform, { url, media, onLoad: resolve })),
      );
    },
    {
      modules: { react: '/@id/react', reactDom: '/@id/react-dom/client', scrubline: '/@id/scrubline/react' },
      url,
    },
  );

  await expect(page.locator('#waveform canvas')).toHaveScreenshot('sine.png');
});

// The error goes to onError instead of being reported: reportError would run right after the
// listener, before the code after the await.
test('<Waveform> passes an error to onError instead of reporting it', async ({ page }) => {
  const result = await page.evaluate(
    async ({ modules, url }) => {
      const { createElement }: typeof import('react') = (await import(modules.react)).default;
      const { createRoot }: typeof import('react-dom/client') = (await import(modules.reactDom)).default;
      const { Waveform }: typeof import('scrubline/react') = await import(modules.scrubline);
      let reported = false;
      window.addEventListener('error', () => {
        reported = true;
      });
      const media = document.querySelector('video')!;
      const error = await new Promise((resolve) =>
        createRoot(document.querySelector('#waveform')!).render(createElement(Waveform, { url, media, onError: resolve })),
      );
      return { error: error instanceof Error, reported };
    },
    {
      modules: { react: '/@id/react', reactDom: '/@id/react-dom/client', scrubline: '/@id/scrubline/react' },
      url: missing,
    },
  );

  expect(result).toEqual({ error: true, reported: false });
});
