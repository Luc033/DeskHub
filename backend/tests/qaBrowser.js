// Optional local adapter for Firefox distributions with Playwright's protocol.
async function launch(firefox) {
  if (firefox && process.env.PW_QA) {
    const browser = await require(process.env.PW_QA).firefox.launch({ headless: true });
    return {
      close: () => browser.close(),
      async newPage() {
        const page = await browser.newPage();
        page.evaluateOnNewDocument = (fn) => page.addInitScript(fn);
        page.setViewport = (size) => page.setViewportSize(size);
        page.browserContext = () => ({
          setCookie: (cookie) => page.context().addCookies([{ ...cookie, path: '/' }]),
        });
        const wait = page.waitForFunction.bind(page),
          select = page.waitForSelector.bind(page);
        page.waitForFunction = (fn, opts, arg) => wait(fn, arg, opts);
        page.waitForSelector = (selector, opts = {}) =>
          select(selector, { state: opts.hidden ? 'hidden' : 'attached' });
        return page;
      },
    };
  }
  return require('puppeteer').launch(
    firefox
      ? { browser: 'firefox', executablePath: process.env.FIREFOX_BIN }
      : {
          executablePath: process.env.CHROME_BIN,
          args: process.env.CHROME_TEST_ARGS?.split(' ') ?? [],
        },
  );
}
module.exports = launch;
