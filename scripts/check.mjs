import {verifyTraining} from './verify-training.mjs';
import {server} from './serve.mjs';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium} = createRequire(import.meta.url)('playwright-core');
const browser = await chromium.launch({channel: process.platform === 'win32' ? 'msedge' : 'chrome'});
try {
	server.listen(0,'127.0.0.1');
	await new Promise(resolve=>server.once('listening',resolve));
	const url = process.argv[2] || 'http://localhost:' + server.address().port + '/cstimer1/';
	const page = await browser.newPage();
	const errors = [];
	page.on('pageerror', e=>{console.error(e);errors.push(e.message)});
	if (!process.argv[2]) {
		// Prime the old cache-first worker with stale HTML and JS before deploying.
		const [serve] = server.listeners('request');
		function legacy(req,res) {
			if (req.url.endsWith('/sw.js')) return res.writeHead(200,{'Content-Type':'text/javascript'}).end(readFileSync('dist/sw.js'));
			if (req.url.endsWith('/')) return res.end('<title>Legacy</title>');
			if (req.url.endsWith('/js/cstimer.js')) return res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'max-age=600'}).end('window.legacy=true');
			return serve(req,res);
		}
		server.off('request',serve).on('request',legacy);
		await page.goto(url);
		await page.evaluate(async ()=>{
			await navigator.serviceWorker.register('sw.js');
			await navigator.serviceWorker.ready;
		});
		server.off('request',legacy).on('request',serve);
		await page.reload();
		assert.equal(await page.title(),'Legacy');
	}
	await page.goto(url+'?lang=ru-ru');
	await page.waitForFunction(()=>window.tools?.getCurScramble()?.[0]==='333');
	await page.evaluate(()=>extLoader.load());
	assert(await page.evaluate(()=>[...document.styleSheets].some(s=>s.href?.includes('/css/style.css?v=') && s.cssRules.length)));
	const menu = page.locator('select.twolv1').first();
	const standard = await menu.inputValue();
	const modes = page.locator('#scrambleDiv select.twolv2');
	async function selectOBL() {
		await menu.selectOption({label:'Скваер'});
		assert.equal(await modes.locator('option[value="sq1obl"]').textContent(), 'OBL');
		assert.equal(await modes.locator('option[value="sq1cpep"]').textContent(), 'CPEP');
		await modes.selectOption('nocache_sqobl');
	}
	async function solve() {
		const text = await page.evaluate(()=>tools.getCurScramble()[1]);
		await page.evaluate(()=>document.activeElement.blur());
		await page.keyboard.press('Space',{delay:700});
		await page.waitForTimeout(500);
		await page.keyboard.press('Space');
		await page.waitForFunction(async s=>(await storage.get(1)).some(t=>t[1]===s),text);
		return text;
	}
	const ordinary = await solve();
	await selectOBL();
	const panel = page.locator('#trainingPanel');
	await panel.waitFor();
	const counts = await page.evaluate(verifyTraining);
	console.log(counts);
	assert.deepEqual(Object.values(counts).map(c=>c[0]),[169,7,7,49,8,185,41,57,21,472,302,19,95,179,44,17,967]);
	assert.deepEqual(counts.sqpbl,[967,15472]);
	const auf = panel.locator('input');
	assert.equal(await auf.isChecked(),false);
	const base = await page.evaluate(()=>tools.getCurScramble()[1]);
	assert(await page.evaluate(s=>trainingCases.sqobl.some(row=>row[3]===s),base));
	await auf.check();
	await auf.uncheck();
	assert.equal(await page.evaluate(()=>tools.getCurScramble()[1]),base);
	await auf.check();
	await panel.locator('button').click();
	await panel.locator('.trainingAnswer').waitFor();
	await page.locator('.mybutton.c6').click();
	await page.waitForFunction(()=>[...document.querySelectorAll('#toolsDiv img')].some(img=>
		img.naturalWidth && img.src==='data:image/svg+xml;base64,'+btoa(image.draw(tools.getCurScramble()).render())));
	assert(await page.evaluate(()=>{
		const text = tools.getCurScramble()[1];

		const standard = image.draw(['sqrs',text,0]).render();
		const obl = image.draw(tools.getCurScramble()).render();
		const solution = document.querySelector('.trainingAnswer').textContent;

		return !document.querySelector('#trainingPanel svg') && standard===obl &&
			(obl.match(/fill:#(?:000|fff);stroke:#737989;/g) || []).length === 16 &&
			!obl.includes('#ff0') &&
			solution.length>0;
	}));
	await page.locator('.mybutton.c1').click();
	assert.equal(await page.locator('.dialogoption input[name=scrHighlightFork]').count(),0);
	const scheme = page.locator('.options .tab').last();
	assert.match(await scheme.innerText(),/Цветовая схема/i);
	await page.waitForFunction(()=>!$('.dialog').is(':animated'));
	await scheme.click();
	await page.waitForFunction(()=>$('.squareScheme').offset().top < $('.dialog .tabValue').offset().top + 100);
	const top = page.locator('.squareScheme button[data-face="0"]');
	const bottom = page.locator('.squareScheme button[data-face="3"]');
	for (const row of [top,bottom]) {
		assert.deepEqual(await row.evaluateAll(buttons=>buttons.map(b=>b.value)),['#000','#ff0','#fff']);
	}
	for (const [u,d] of [[0,2],[0,1],[2,1],[2,0],[1,0],[1,2]]) {
		await top.nth(u).click();
		await bottom.nth(d).click();
		assert(await top.nth(d).isDisabled() && await bottom.nth(u).isDisabled());
		assert.equal(await top.nth(u).getAttribute('aria-pressed'),'true');
		assert.equal(await bottom.nth(d).getAttribute('aria-pressed'),'true');
	}
	assert(await scheme.evaluate(el=>el.classList.contains('enable')));
	assert.equal(await page.locator('.mulcolor[name=colsq1]').count(),4);
	await page.locator('.dialog .buttonOK').first().click();
	await page.waitForFunction(()=>kernel.getProp('colsq1')==='#ff0#f80#0f0#fff#f00#00f');
	assert(await page.evaluate(()=>['sqrs','sq1pll','sqrcsp','sq1h','sq1t',...Object.keys(algTrainer.sets).filter(t=>t.startsWith('nocache_sq'))].every(type=>{
		const svg=image.draw([type,tools.getCurScramble()[1],0]).render();
		return svg.includes('fill:#ff0;') && svg.includes('fill:#fff;');
	})));
	const scramble = await solve();
	await page.reload();
	await page.waitForFunction(()=>window.tools?.getCurScramble()?.[0]==='nocache_sqobl');
	assert(await auf.isChecked());
	assert.equal(await page.evaluate(()=>kernel.getProp('colsq1')),'#ff0#f80#0f0#fff#f00#00f');
	await menu.selectOption(standard);
	await page.waitForFunction(()=>tools.getCurScramble()[0]==='333');
	assert(await panel.isHidden());
	const saved = await page.evaluate(()=>storage.exportAll());
	await page.evaluate(data=>storage.importAll(data),saved);
	const imported = await page.evaluate(()=>storage.exportAll());
	assert.deepEqual(imported.session1,saved.session1);
	assert.deepEqual(imported.session1.map(time=>time[1]),[ordinary,scramble]);
	// Drive the actual menus and compare the tool's displayed image to the issued scramble.
	const groups = await page.evaluate(()=>scrdata.map(([label,entries])=>
		[label,entries.map(e=>e[1]).filter(t=>algTrainer.sets[t])]).filter(g=>g[1].length));
	assert.equal(groups.flatMap(g=>g[1]).length,17);
	for (const [label,types] of groups) {
		await menu.selectOption({label});
		assert.equal(await modes.locator('option[value="ftol3t"]').count(),0);
		assert.deepEqual(await modes.locator('option').evaluateAll(options=>options
			.filter(option=>algTrainer.sets[option.value]).map(option=>option.value)),types);
		assert(await modes.evaluate(select=>new Set([...select.options].map(option=>getComputedStyle(option).color)).size===1));
		if (types.includes('nocache_fto1l3t')) {
			for (const type of ['ftol4t','ftotcp']) {
				assert.equal(await modes.locator('option[value="'+type+'"]').count(),1);
			}
		}
		for (const type of types) {
			await modes.selectOption(type);
			await page.waitForFunction(t=>tools.getCurScramble()[0]===t,type);
			await panel.waitFor();
			if (type==='nocache_333f2l') await panel.locator('select').selectOption('BL');
			if (type==='nocache_sqpbl') {
				assert.equal(await modes.locator('option:checked').innerText(),'PBL');
				await auf.uncheck();
				await page.locator('#scrambleDiv .title input').click();
				assert.equal(await page.locator('.sflt .sgrp').count(),44);
				await page.locator('.sflt input[type=button]').nth(1).click();
				await page.getByRole('searchbox', {name:'Поиск по названию'}).fill('Solved / E');
				await page.locator('.scropt-results label[title="Solved on top-Solved / E"] input').check();
				await page.locator('.dialog .buttonOK').first().click();
				await page.locator('.dialog .sflt').waitFor({state:'hidden'});
				await page.waitForFunction(()=>tools.getCurScramble()[1]===trainingCases.sqpbl.find(row=>row[0]==='pbl-solved-e')[3]);
				await panel.locator('button').click();
				assert.equal(await panel.locator('.trainingAnswer').innerText(),
					await page.evaluate(()=>trainingCases.sqpbl.find(row=>row[0]==='pbl-solved-e')[4]));
				await auf.check();
				await page.reload();
				await page.waitForFunction(()=>tools.getCurScramble()[0]==='nocache_sqpbl');
				assert(await auf.isChecked());
				assert.match(await panel.locator('strong').innerText(),/Solved \/ E$/);
				assert(await page.evaluate(()=>{
					const current=tools.getCurScramble();
					return image.draw(current).render()===image.draw(['sqrs',current[1],0]).render();
				}));
			}
			if (await auf.isVisible()) await auf.check();
			await panel.locator('button').click();
			await panel.locator('.trainingAnswer').waitFor();
			await page.waitForFunction(()=>[...document.querySelectorAll('#toolsDiv img')].some(img=>
				img.naturalWidth && img.src==='data:image/svg+xml;base64,'+btoa(image.draw(tools.getCurScramble()).render())));
			assert(await page.evaluate(t=>{
				const key=algTrainer.sets[t];
				const text=tools.getCurScramble()[1];
				const solution=document.querySelector('.trainingAnswer').textContent;
				return trainingCases[key].some((row,index)=>algTrainer.alignments(key,row).some((_,phase)=>{
					const item=algTrainer.variant(key,index,phase,'BL');
					return item.scramble===text && item.solution===solution;
				}));
			},type),type);
			if (type==='nocache_333f2l') {
				await page.reload();
				await panel.waitFor();
				assert.equal(await panel.locator('select').inputValue(),'BL');
				assert(await auf.isChecked());
			}
			if (type==='nocache_ftol2c') {
				await page.locator('#scrambleDiv .title input').click();
				await page.locator('.sflt .sgrp > .click').first().click();
				for (const container of ['.sgrp', '.sdetail']) {
					const thumb = page.locator('.sflt ' + container + ' img').first();
					assert(await thumb.evaluate(async img=>{
						await img.decode();
						const style = getComputedStyle(img);
						const bounds = img.getBoundingClientRect();
						const relativeWidth = parseFloat(style.width) / parseFloat(style.fontSize);
						return relativeWidth > 9 &&
							Math.abs(bounds.width / bounds.height - img.naturalWidth / img.naturalHeight) < 0.03;
					}));
				}
				assert(await page.locator('.sflt .sgrp').first().evaluate(group=>
					group.querySelector('img').getBoundingClientRect().bottom <=
					group.querySelector('.click').getBoundingClientRect().top));
				const search = page.getByRole('searchbox', {name:'Поиск по названию'});
				await search.fill('l2c 8');
				const result = page.locator('.scropt-results input');
				assert.equal(await result.count(),1);
				await result.uncheck();
				await search.fill('');
				await page.locator('.sflt .sgrp > .click').nth(1).click();
				const grouped = page.locator('.sflt .sdetail label[title$="-L2C 8"]');
				assert.equal(await grouped.locator('input').isChecked(),false);
				await grouped.locator('input').check();
				await search.fill('l2c 8');
				assert(await result.isChecked());
				await page.locator('.dialog .buttonOK').first().click();
			}
			if (type==='nocache_fto3l3t') {
				await page.locator('#scrambleDiv .title input').click();
				await page.locator('.sflt input[type=button]').nth(1).click();
				await page.locator('.sflt label[title="TL"] input').check();
				await page.locator('.dialog .buttonOK').first().click();
				await page.locator('.dialog .sflt').waitFor({state:'hidden'});
				await page.waitForFunction(()=>document.querySelector('#trainingPanel strong').textContent.includes('→ LT'));
				const previous=await page.evaluate(()=>tools.getCurScramble()[1]);
				const history=page.locator('#scrambleDiv .title nobr').last().locator('span');
				await history.last().click();
				await panel.waitFor();
				await history.first().click();
				assert.equal(await page.evaluate(()=>tools.getCurScramble()[1]),previous);
				assert(await auf.isDisabled());
				await history.last().click();
				assert(await auf.isEnabled());
			}
		}
	}
	await selectOBL();
	await panel.waitFor();
	await page.locator("#scrambleDiv .title input").click();
	await page.waitForFunction(()=>{
		const images = [...document.querySelectorAll(".sflt img")];
		return images.length===185 && images.every(img=>img.naturalWidth);
	});
	const search = page.getByRole('searchbox', {name:'Поиск по названию'});
	await search.fill('  TrEE   /  LeFt ');
	const choices = page.locator('.scropt-results label');
	assert.deepEqual(await choices.locator('span').allTextContents(),[
		'Tree / Left Cut','Tree / Left Kite','Tree / Left Pinwheel'
	]);
	await choices.first().locator('input').uncheck();
	await search.fill('case-that-does-not-exist');
	assert(await page.getByText('Ничего не найдено').isVisible());
	await search.fill('');
	assert.equal(await page.locator('.sflt label:visible').count(),185);
	assert.equal(await page.locator('.sflt label[title="Tree / Left Cut"] input').isChecked(),false);
	assert(await page.locator('.sflt label[title="Tree / Left Kite"] input').isChecked());
	await page.locator('.dialog .buttonOK').first().click();
	await page.locator('.dialog .sflt').waitFor({state:'hidden'});
	await page.locator('#scrambleDiv .title input').click();
	assert.equal(await page.locator('.sflt label[title="Tree / Left Cut"] input').isChecked(),false);
	await page.locator('.dialog .buttonOK').first().click();
	await page.locator('.dialog .sflt').waitFor({state:'hidden'});
	await page.evaluate(()=>kernel.setProp('scrType','ftol3t','session'));
	await page.waitForFunction(()=>tools.getCurScramble()[0]==='nocache_fto1l3t');
	assert.equal(await modes.inputValue(),'nocache_fto1l3t');
	assert.match(await page.evaluate(()=>scramble.getTypeName('ftol3t')),/>L3T$/);
	await page.evaluate(()=>{
		const properties = $.getStorage('properties',{});
		properties.scrType = 'ftol3t';
		properties.scrHighlightFork = true;
		const sessions = JSON.parse(properties.sessionData);
		sessions[properties.session || 1].opt.scrType = 'ftol3t';
		properties.sessionData = JSON.stringify(sessions);
		$.setStorage('properties',properties);
	});
	await page.reload();
	await page.waitForFunction(()=>window.tools?.getCurScramble()?.[0]==='nocache_fto1l3t');
	assert.equal(await modes.locator('option[value="ftol3t"]').count(),0);
	assert(await modes.evaluate(select=>new Set([...select.options].map(option=>getComputedStyle(option).color)).size===1));
	assert.deepEqual(await page.evaluate(()=>storage.get(1)),saved.session1);
	assert.deepEqual(errors,[]);
	console.log('Passed all training sets, image tool, solves, reload and import',url);
} finally {
	await browser.close();
	server.close();
}
