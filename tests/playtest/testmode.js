// Loaded before every test by run.sh (node --require): each browser page starts in the game's test mode
// (localStorage tk-test = 1, as ?test=1 sets it), so the books taken down for players (Books 1-3, hidden since
// the Diaochan book went live) stay open to the tests. A test that sets tk-test itself keeps its own value;
// PLAYTEST_LIVE=1 leaves it off, for the checks of what a player sees (live-books).
// In both modes, no service worker: the site's offline worker (offline.js, sw.js) answers the site's own requests from
// its cache, out of reach of a test's page.route (misaeng-look's planted stall timed out on it). A test that passes
// serviceWorkers itself keeps its own value.
// not passed on to child processes (npm is node too: it would load this again, which runs npm...)
process.env.NODE_OPTIONS = (process.env.NODE_OPTIONS || '').replace(/--require\s+\S*testmode\.js/, '').trim();
const root = require('child_process').execSync('npm root -g', { env: { ...process.env, NODE_OPTIONS: '' } }).toString().trim();
const pw = require(root + '/playwright');
const live = !!process.env.PLAYTEST_LIVE;
// tk-harness: the game honours a saved tk-test only under the harness (a player's is cleared; theirs lasts a tab)
const on = () => { try { localStorage.setItem('tk-harness', '1'); if (localStorage.getItem('tk-test') == null) localStorage.setItem('tk-test', '1'); } catch (e) {} };
const noSW = (o = {}) => ({ serviceWorkers: 'block', ...o });
// PLAYTEST_CPU=4: every page's CPU slowed that many times (Chromium's DevTools throttling), for the flaky-on-a-slow-phone runs
const cpu = +process.env.PLAYTEST_CPU || 0;
const throttle = async (c, page) => { if (!cpu || !c.newCDPSession) return; try { const s = await c.newCDPSession(page); await s.send('Emulation.setCPUThrottlingRate', { rate: cpu }); } catch (e) {} };
const slow = c => { if (!cpu) return c; const np = c.newPage.bind(c); c.newPage = async (...a) => { const p = await np(...a); await throttle(c, p); return p; }; return c; };
for (const type of [pw.chromium, pw.firefox, pw.webkit].filter(Boolean)) {
  const launch = type.launch.bind(type);
  type.launch = async (...a) => {
    const b = await launch(...a);
    const newContext = b.newContext.bind(b), newPage = b.newPage.bind(b);
    b.newContext = async (o, ...r) => { const c = slow(await newContext(noSW(o), ...r)); if (!live) await c.addInitScript(on); return c; };
    b.newPage = async (o, ...r) => { const p = await newPage(noSW(o), ...r); if (!live) await p.addInitScript(on); await throttle(p.context(), p); return p; };
    return b;
  };
}
