import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {server} from './serve.mjs';

const {chromium} = createRequire(import.meta.url)('playwright-core');
const browser = await chromium.launch({channel: process.platform === 'win32' ? 'msedge' : 'chrome'});
try {
	server.listen(0, '127.0.0.1');
	await new Promise(resolve => server.once('listening', resolve));
	const url = 'http://localhost:' + server.address().port + '/cstimer1/?lang=ru-ru';
	const errors = [];
	async function freshPage() {
		const page = await browser.newPage({serviceWorkers:'block'});
		page.setDefaultTimeout(6000);
		page.on('pageerror', e => { errors.push(e.message); console.error(e); });
		await page.goto(url);
		await page.waitForFunction(() => window.tools?.getCurScramble()?.[0] === '333');
		await page.evaluate(() => extLoader.load());
		return page;
	}
	let page = await freshPage();
	const ready = n => page.waitForFunction(n => window.stats?.getTimesStatsTable().timesLen === n, n);
	async function open(idx) {
		await page.locator('#stats tr[data="' + idx + '"] td').nth(1).click();
		await page.locator('.dialogcfm .buttonOK[value="Реконструкция"]').click();
		await page.locator('.dialogrecons .reconsNav').waitFor();
	}
	async function close() {
		await page.locator('.dialog .buttonOK').first().click();
		await page.locator('.dialog').waitFor({state:'hidden'});
	}
	// Observe the actual replay scene without changing the recorder or its move parser.
	async function observePlayer() {
		await page.evaluate(() => {
			const init = puzzleFactory.init;
			puzzleFactory.init = (opts, listener, parent, cb) => init(opts, listener, parent, (obj, fresh) => {
				if (parent.closest('.replayPlayer').length) window.player = obj;
				cb(obj, fresh);
			});
		});
	}
	async function solved() {
		await page.waitForFunction(() => window.player?.isSolved() === 0);
	}
	await observePlayer();
	await page.evaluate(() => {
		kernel.setProp('input', 'v');
		kernel.pushSignal('scramble', ['333', "R U R' U'", 0]);
	});
	await page.keyboard.press('Space');
	for (const key of ['j', 'i', 'f', 'k']) {
		await page.keyboard.press(key);
		await page.waitForTimeout(key === 'i' ? 650 : 150);
	}
	await ready(1);
	const virtual = await page.evaluate(() => stats.timesAt(0));
	console.log('Virtual', virtual);
	assert.equal(virtual[1], "R U R' U'");
	const tokens = virtual[4][0].split(' ').map(m => m.split('@'));
	assert.deepEqual(tokens.map(m => m[0]), ['U', 'R', "U'", "R'"]);
	assert.equal(+tokens[3][1], virtual[0][1]);
	await open(0);
	const button = name => page.locator('.dialogrecons .playbutton[data="' + name + '"]');
	const details = () => page.locator('.dialogrecons .reconsDetails');
	await button('p').click();
	assert.equal(await details().locator('tbody td').last().innerText(), '4');
	assert.equal(await details().locator('tbody td').nth(1).innerText(), await page.evaluate(() => kernel.pretty(stats.timesAt(0)[0][1])));
	assert.equal(await details().locator('.reconsScramble').innerText(), virtual[1]);
	assert((await details().innerText()).includes('Ходы 4 · TPS ' + (4000 / virtual[0][1]).toFixed(2)));
	assert((await details().innerText()).includes(((tokens[2][1] - tokens[1][1]) / 1000).toFixed(3) + ' с'));
	await button('s').click();
	await button('n').click();
	assert.equal(await details().locator('.selected').innerText(), 'U');
	await button('l').click();
	assert.equal(await details().locator('.selected').count(), 0);
	await details().locator('.reconsMoves span').nth(1).click();
	assert.equal(await details().locator('.selected').innerText(), 'R');
	await page.locator('.dialogrecons input[type=range]').press('End');
	await solved();
	await button('s').click();
	await page.waitForFunction(() => player.twistyScene.isMoveFinished() && player.isSolved() !== 0);
	await button('p').click();
	await solved();
	await details().locator('select').selectOption('roux');
	assert(await details().locator('tbody td').count() >= 3);
	await close();

	// Inject Bluetooth notifications at the giiker.js callback boundary.
	const smart = await page.evaluate(() => {
		let notify;
		giikerutil.setCallback = fn => { notify = fn; };
		giikerutil.checkScramble = () => true;
		kernel.setProp('giiVRC', 'n');
		kernel.setProp('giiBS', false);
		kernel.setProp('input', 'g');
		kernel.hideDialog();
		const scramble = "F R U R' U' F'";
		kernel.pushSignal('scramble', ['333', scramble, 0]);
		const cube = new mathlib.CubieCube();
		for (const move of scramble.split(' ')) cube.selfMoveStr(move);
		const now = Date.now();
		notify(cube.toFaceCube(), [], [100, now], '333');
		for (const [move, ms] of [['F',0],['U',100],['R',600],["U'",800],["R'",900],["F'",1800]]) {
			cube.selfMoveStr(move);
			notify(cube.toFaceCube(), [move.padEnd(2)], [1000 + ms, now + 900 + ms], '333');
		}
		kernel.setProp('input', 't');
		return stats.timesAt(1);
	});
	console.log('Bluetooth fixture', smart);
	assert.deepEqual(smart[4], ["F@0 U@100 R@600 U'@800 R'@900 F'@1800", '333']);
	assert.equal(smart[0][1], 1800);
	await open(1);
	await button('e').click();
	await solved();
	assert.match(await details().innerText(), /Ходы 6 · TPS 3\.33/);
	assert.match(await details().innerText(), /0\.900 с[\s\S]*0\.500 с/);
	const view = page.getByRole('group', {name:'Повернуть куб', exact:true});
	const turn = name => view.getByRole('button', {name, exact:true}).click();
	const frame = () => page.locator('.dialogrecons canvas').evaluate(canvas => canvas.toDataURL());
	await page.waitForFunction(() => player.twistyScene.isMoveFinished());
	const originalFrame = await frame();
	const slider = page.locator('.dialogrecons input[type=range]');
	const originalTime = await slider.inputValue();
	await turn('Повернуть куб вверх');
	assert.notEqual(await frame(), originalFrame);
	assert.equal(await slider.inputValue(), originalTime);
	assert.equal(await page.evaluate(() => player.isSolved()), 0);
	await turn('Повернуть куб вправо');
	assert.notEqual(await frame(), originalFrame);
	await turn('Сбросить вид');
	assert(await frame() === originalFrame, 'Reset view restores the original camera');
	await button('s').click();
	await button('p').click();
	assert.equal(await button('p').getAttribute('title'), 'Пауза');
	await turn('Повернуть куб вниз');
	assert.equal(await button('p').getAttribute('title'), 'Пауза');
	await solved();
	await page.locator('.dialogrecons .reconsNav input').first().click();
	assert.equal(await details().locator('.reconsScramble').innerText(), virtual[1]);
	await button('e').click();
	await solved();
	await close();
	// Legacy extension without puzzle, manual time, untimed solution, DNF, virtual 2x2.
	await page.evaluate(() => {
		for (const [time, scramble, ext] of [
			[[2000,1000], "U R", ["R'@0 U'@1000"]],
			[[0,13000], "R2 D"],
			[[0,2000], "F U", ["U' F'", '333']],
			[[-1,900], "R U F", ["U@0 R@900", '333']],
			[[0,500], "R F", ["F'@0 R'@500", '222', 2]]
		]) kernel.pushSignal('time', ['', scramble, time, 0, ext]);
	});
	await ready(7);
	await page.waitForFunction(async () => (await storage.get(1)).length === 7);
	await page.reload();
	await ready(7);
	await observePlayer();
	if (!await page.locator('#toolsDiv').isVisible()) await page.locator('.mybutton.c6').click();
	await page.evaluate(() => kernel.setProp('toolHide', false));
	const reconsCategory = await page.evaluate(() => TOOLS_RECONS);
	const toolMenus = page.locator('#toolsDiv > div > span > select');
	await toolMenus.first().selectOption({label: reconsCategory});
	await toolMenus.nth(1).selectOption('recons');
	const summary = () => page.locator('#toolsDiv .reconsSummary');
	console.log(await summary().innerText());
	assert.match(await summary().innerText(), /с записью 6\/7/);
	assert.match(await summary().innerText(), /n=5.*Ходы 3\.20/);
	const avg = (4000 / virtual[0][1] + 6000 / 1800 + 2 + 1 + 4) / 5;
	assert((await summary().innerText()).includes('TPS ' + avg.toFixed(2)));
	await open(2);
	await button('e').click();
	await solved();
	assert.match(await details().innerText(), /Ходы 2 · TPS 2\.00/);
	const next = () => page.locator('.dialogrecons .reconsNav input').last().click();
	await next();
	assert.match(await details().innerText(), /ходы не записаны/);
	assert(await button('e').isHidden());
	await next();
	assert.match(await details().innerText(), /Нет корректных меток/);
	assert(await button('e').isHidden());
	await next();
	assert.match(await details().innerText(), /DNF/);
	assert.equal(await details().locator('select').count(), 0);
	await next();
	await button('e').click();
	await solved();
	assert.equal(await page.evaluate(() => player.twisty.options.dimension), 2);
	assert.equal(await details().locator('select').count(), 0);
	assert.match(await details().innerText(), /Ходы 2 · TPS 4\.00/);
	await close();
	// Export the actual file, then restore it through the UI in an empty profile.
	await page.locator('.mybutton.c2').click();
	const exported = page.waitForEvent('download');
	await page.locator('.dialogexport a[download]').first().click();
	const file = await readFile(await (await exported).path());
	const saved = JSON.parse(file).session1;
	assert.deepEqual(saved.slice(0,2), [virtual,smart]);
	page = await freshPage();
	await page.locator('.mybutton.c2').click();
	const chooser = page.waitForEvent('filechooser');
	await page.locator('.dialogexport .expUpDown a').first().click();
	page.once('dialog', d => d.accept());
	const reload = page.waitForEvent('load');
	await (await chooser).setFiles({name:'cstimer.txt', mimeType:'text/plain', buffer:file});
	await reload;
	await ready(7);
	assert.deepEqual(await page.evaluate(() => storage.get(1)), saved);
	await observePlayer();
	await page.setViewportSize({width:390,height:844});
	await summary().waitFor();
	assert(await page.evaluate(() => document.getElementById('toolsDiv').getBoundingClientRect().bottom <=
		document.getElementById('stats').getBoundingClientRect().top + 1));
	await open(0);
	await button('e').click();
	await solved();
	await close();
	await page.setViewportSize({width:1280,height:720});
	await page.evaluate(() => {
		kernel.pushSignal('time', ['', '(1,0) /', [0,800], 0, ['/@0 (-1,0)@800','sq1',2]]);
	});
	await open(7);
	await button('e').click();
	await solved();
	assert(await view.isHidden());
	assert.match(await details().innerText(), /Ходы 2 · TPS 2\.50/);
	await close();
	await page.evaluate(() => puzzleFactory.popupReplay('M E S', "S'@0 E'@200 M'@400", '333'));
	await page.locator('.dialogshare .playbutton[data=e]').click();
	await solved();
	await close();
	await page.evaluate(() => puzzleFactory.popupReplay('R', "R' // Solution", '333', "R'"));
	await page.locator('.dialogshare .playbutton[data=e]').click();
	await solved();
	const alg = await page.locator('.dialogshare a').getAttribute('href');
	assert.equal(new URL(alg).searchParams.get('alg'), "R'");
	await close();
	assert.deepEqual(errors, []);
	console.log('Replay, navigation, metrics, summary, reload and file round trip passed');
} finally {
	await browser.close();
	server.close();
}
