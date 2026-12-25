var trainStat = execMain(function() {
	var isEnable;

	var div = $('<div style="font-size:0.9em;" />');
	var table = $('<table class="table">');
	var methodSelect = $('<select>');
	var tableTh = $('<tr>').append($('<th colspan=2 style="padding:0;">').append(methodSelect), '<th>N</th><th>best</th><th>mean</th>');

	function timeMapAt(idxMap, idx) {
		return stats.timeAt(idxMap[idx]);
	}

	function bar(width, cls) {
		return '<span class="cntbar' + (cls ? ' ' + cls : '') + '" style="height:0.25em;float:left;border:none;width:' + width + '%;">&nbsp;</span>';
	}

	function renderCaseRow(table, row, imgGen, barClasses) {
		var cells = '';
		for (var i = 5; i < row.length; i++) {
			cells += '<td style="padding-bottom:0;padding-top:0;">' + row[i] + '</td>';
		}
		var tr = $('<tr>' +
			'<td rowspan=2 style="padding-bottom:0;padding-top:0;">' + row[1] + '</td>' +
			'<td rowspan=2 style="padding:0;width:2em;"><img/></td>' +
			'<td rowspan=2 style="padding-bottom:0;padding-top:0;">' + row[2] + '</td>' +
			'<td colspan=4 style="padding:0;">' +
			bar(row[3], barClasses[0]) + bar(row[4], barClasses[1]) +
			'</td></tr><tr>' + cells + '</tr>');
		var img = tr.find('img');
		img.css({
			'width': '2em',
			'height': '2em',
			'display': 'block'
		});
		imgGen(row[0], img);
		table.append(tr);
		return img;
	}

	function update() {
		if (!isEnable) {
			return;
		}
		var nsolv = stats.getTimesStatsTable().timesLen;
		var nrec = nsolv;
		var method = methodSelect.val() || 'AUTO';
		if (method == 'AUTO') {
			method = methodByType[kernel.getProp('scrType', '333')];
		}
		if (!method) {
			table.empty().append(tableTh);
			tableTh.after('<tr><td colspan=5>' + TOOLS_TRAINSTAT_UNSUPPORTED + '</td></tr>');
			methodSelect.rechg(procClick);
			return;
		}
		var cfg = methodCfgs[method];
		var names = scrMgr.getExtra(cfg.type, 0);
		var imgGen = scrMgr.getExtra(cfg.type, 2);
		var nvalid = 0;
		var caseCnts = [];
		for (var s = nsolv - 1; s >= nsolv - nrec; s--) {
			var caseData = stats.getExtraInfo('scramcase_' + method, s)
			if (!caseData) {
				continue;
			}
			var cur = caseData[0];
			caseCnts[cur] = caseCnts[cur] || [];
			caseCnts[cur].push(s);
		}

		table.empty().append(tableTh);

		var maxSubt = 0;
		for (var i = 0; i < names.length; i++) {
			if (!caseCnts[i]) {
				continue;
			}
			var statObj = new TimeStat([], caseCnts[i].length, timeMapAt.bind(null, caseCnts[i]));
			var statRet = statObj.getAllStats();
			var nsuc = caseCnts[i].length - statRet[0];
			if (nsuc == 0) {
				caseCnts[i] = null;
				continue;
			}
			var mean = statRet[1];
			var best = statObj.bestTime;
			caseCnts[i] = [best, mean, nsuc, caseCnts[i].length];
			maxSubt = Math.max(maxSubt, mean);
		}

		var barClasses = ['', 'sty2'];
		for (var i = 0; i < names.length; i++) {
			if (!caseCnts[i]) {
				continue;
			}
			var caseCnt = caseCnts[i];
			renderCaseRow(table, [
				i,
				names[i],
				caseCnt[2] + '/' + caseCnt[3],
				caseCnt[0] / maxSubt * 100,
				(caseCnt[1] - caseCnt[0]) / maxSubt * 100,
				kernel.pretty(caseCnt[0]),
				kernel.pround(caseCnt[1])
			], imgGen, barClasses);
			nvalid++;
		}
		methodSelect.rechg(procClick);
		if (nvalid == 0) {
			tableTh.after('<tr><td colspan=5>' + TOOLS_RECONS_NODATA + '</td></tr>');
			return;
		}
	}

	function procClick(e) {
		if (e.type == 'change') {
			update();
			return;
		}
	}

	function procSignal(signal, value) {
		var method = methodSelect.val();
		if (!method || method == 'AUTO') {
			update();
		}
	}

	function execFunc(fdiv, signal) {
		if (!(isEnable = (fdiv != undefined))) {
			return;
		}
		if (/^scr/.exec(signal)) {
			return;
		}
		fdiv.empty().append(div.append(table));
		update();
	}

	var methodCfgs = {
		PLL: { type: 'pll' },
		OLL: { type: 'oll' },
		COLL: { type: 'coll' },
		ZBLL: { type: 'zbll' },
		EG: { type: '222eg0', label: 'EG (2x2)' },
		CLL: { type: 'cll' },
		L3T: { type: 'ftol3t', label: 'L3T (FTO)' },
		TCP: { type: 'ftotcp', label: 'TCP (FTO)' },
		F2L: { type: 'lsll2' }
	};
	var methodByType = {};
	for (var key in methodCfgs) {
		methodByType[methodCfgs[key].type] = key;
	}
	methodByType['222eg1'] = 'EG';
	methodByType['222eg2'] = 'EG';

	function calcCaseExtra(method, time, idx) {
		return [scrMgr.identCase(methodCfgs[method].type, time[1])];
	}

	$(function() {
		if (typeof tools != "undefined") {
			tools.regTool('trainstat', TOOLS_TRAINING + '>' + TOOLS_TRAINSTAT, execFunc);
		}
		stats.regUtil('trainstat', update);
		kernel.regListener('trainstat', 'property', procSignal, /^scrType$/);
		methodSelect.append('<option value="AUTO">' + TOOLS_TRAINSTAT_AUTO + '</option>');
		var methods = ['PLL', 'OLL', 'F2L', 'COLL', 'ZBLL', 'EG', 'CLL', 'L3T', 'TCP'];
		for (var i = 0; i < methods.length; i++) {
			methodSelect.append('<option value="' + methods[i] + '">' + (methodCfgs[methods[i]].label || methods[i]) + '</option>');
			stats.regExtraInfo('scramcase_' + methods[i], calcCaseExtra.bind(null, methods[i]));
		}
	});
	return {
		renderCaseRow: renderCaseRow
	};
});
