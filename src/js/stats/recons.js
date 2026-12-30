var recons = execMain(function() {
	var isEnable;
	var titleStr = TOOLS_RECONS_TITLE.split('|');

	var div = $('<div style="font-size:0.9em;">');
	var reconsClick = $('<div>').append('<span class="exturl click"></span>');
	var table = $('<table class="table">');
	var rangeSelect = $('<select>');
	var methodSelect = $('<select>');
	var requestedIdx;
	var requestBack = $('<span class="click">');
	var tableTh = $('<tr>').append($('<th style="padding:0;">').append(methodSelect),
		'<th>' + titleStr[0] + '</th><th>' + titleStr[1] + '</th><th>' + titleStr[2] + '</th><th>' + titleStr[3] + '</th>');

	var pauseThreshold = 500;
	var summary = $('<div class="reconsSummary">');
	var movesLabel = forkText.moves;

	// Older cube records may omit the puzzle id. Never infer it from the live scramble.
	function readRecording(ext) {
		var raw = Array.isArray(ext) && typeof ext[0] == 'string' ? ext[0].trim() : '';
		if (!raw) {
			return;
		}
		var puzzle = typeof ext[1] == 'string' && ext[1] ? tools.puzzleType(ext[1]) : '333';
		var moves = [];
		var stamps = [];
		var timed = true;
		for (var token of raw.split(/\s+/)) {
			var parts = /^([^@]+)(?:@(\d+))?$/.exec(token);
			var ts = parts ? Number(parts[2]) : NaN;
			if (!Number.isSafeInteger(ts) || ts > 0x7fffffff || ts < stamps.at(-1)) {
				timed = false;
			}
			var move = parts ? parts[1] : token.split('@')[0];
			if (!move) {
				return;
			}
			moves.push(move);
			stamps.push(ts);
		}
		return { puzzle: puzzle, raw: raw, moves: moves, stamps: timed ? stamps : null };
	}

	function solveMetrics(time, record) {
		if (!record) {
			return;
		}
		var count = time[4][2];
		var metric = forkText.puzzleCounter;
		if (record.puzzle == '333') {
			count = getMoveCnt(record.moves);
			metric = forkText.cstimerHTM;
		} else if (!Number.isInteger(count) || count <= 0) {
			count = record.moves.length;
			metric = forkText.recordedActions;
		}
		var ms = time[0][1];
		return { count: count, metric: metric, tps: ms > 0 ? count * 1000 / ms : null };
	}

	function renderSummary(total) {
		var recorded = 0, valid = 0, moves = 0, tps = 0;
		for (var i = 0; i < total; i++) {
			var info = stats.getExtraInfo('recordMetrics', i);
			if (!info) {
				continue;
			}
			recorded++;
			if (stats.timesAt(i)[0][0] < 0 || info.tps == null) {
				continue;
			}
			valid++;
			moves += info.count;
			tps += info.tps;
		}
		summary.empty().append(
			$('<b>').text(STATS_SESSION + ' · ' + forkText.recorded + ' ' + recorded + '/' + total),
			$('<div>').text(forkText.means + ' (n=' + valid + ') · ' +
				movesLabel + ' ' + (valid ? (moves / valid).toFixed(2) : '—') +
				' · TPS ' + (valid ? (tps / valid).toFixed(2) : '—')),
			$('<small>').text(forkText.sessionMetrics)
		);
	}

	function renderPauses(panel, record) {
		var gaps = [];
		for (var i = 1; i < record.stamps.length; i++) {
			var gap = record.stamps[i] - record.stamps[i - 1];
			if (gap >= pauseThreshold) {
				gaps.push({ step: i, ms: gap });
			}
		}
		panel.append($('<b>').text(forkText.longestPauses + ' ≥ ' + pauseThreshold + ' ' + forkText.milliseconds));
		var list = $('<div>').appendTo(panel);
		if (!gaps.length) {
			list.text(forkText.noLongPauses);
		}
		gaps.sort((a, b) => b.ms - a.ms).slice(0, 3).forEach(function(gap) {
			var i = gap.step;
			list.append($('<div>').attr('data-step', i).text('#' + i + ' ' + record.moves[i - 1] + ' → ' +
				record.moves[i] + ' · ' + (gap.ms / 1000).toFixed(3) + ' ' + forkText.seconds));
		});
	}

	function renderStages(panel, idx) {
		var method = $('<select>').append('<option value="cf4op">CFOP</option><option value="roux">Roux</option><option value="cf3zb">CFZB</option>');
		method.val((methodSelect.val() || 'cf4op').replace('%', ''));
		var rows = $('<tbody>');
		var header = $('<tr>').append($('<th>').append(method), $('<th>').text(STATS_TIME), $('<th>').text(movesLabel + ' (HTM)'));
		panel.append($('<table class="table">').append($('<thead>').append(header), rows));
		method.change(function() {
			var rec = stats.getExtraInfo('recons_' + method.val(), idx);
			rows.empty();
			if (!rec) {
				rows.append($('<tr>').append($('<td colspan="3">').text(forkText.noStages)));
				return;
			}
			var names = cubeutil.getStepNames(method.val());
			for (var i = names.length - 1; i >= 0; i--) {
				var step = rec.data[i];
				if (step && step[3]) {
					rows.append($('<tr>').append($('<td>').text(names[i].toUpperCase()),
						$('<td>').text(kernel.pretty(step[2] - step[0])), $('<td>').text(step[3])));
				}
			}
		}).change();
	}

	function openSolve(idx) {
		var time = stats.timesAt(idx);
		if (!time) {
			return;
		}
		var record = readRecording(time[4]);
		var panel = $('<div class="reconsDetails">');
		var total = stats.getTimesStatsTable().timesLen;
		function nav(dir, label) {
			var title = dir < 0 ? forkText.previousSolve : forkText.nextSolve;
			return $('<input type="button">').val(label).prop('disabled', idx + dir < 0 || idx + dir >= total)
				.attr({title: title, 'aria-label': title})
				.click(function() { openSolve(idx + dir); });
		}
		panel.append($('<div class="reconsNav">').append(nav(-1, '◀'),
			$('<b>').text('#' + (idx + 1) + ' / ' + total + ' · ' + stats.pretty(time[0], true)), nav(1, '▶')),
			$('<b>').text(SCRAMBLE_SCRAMBLE.trim()), $('<div class="reconsScramble">').text(time[1] || '—'));
		if (!record) {
			panel.append($('<p>').text(forkText.noMoves));
		} else {
			var info = stats.getExtraInfo('recordMetrics', idx);
			var seq = $('<div class="reconsMoves">');
			record.moves.forEach(function(move, i) {
				var label = '#' + (i + 1);
				if (record.stamps) {
					label += ' · ' + (record.stamps[i] / 1000).toFixed(3) + ' ' + forkText.seconds;
				}
				seq.append($('<span>').attr({'data-step': i + 1, title: label}).text(move), ' ');
			});
			panel.append($('<b>').text(movesLabel + ' ' + info.count + ' · TPS ' + (info.tps == null ? '—' : info.tps.toFixed(2))),
				seq, $('<small>').text('TPS = ' + info.metric + ' / ' + forkText.timeWithoutPenalty +
					' (' + (time[0][1] / 1000).toFixed(3) + ' ' + forkText.seconds + ')'));
			if (info.tps == null) {
				panel.append($('<div>').text(forkText.zeroTime));
			}
			if (!record.stamps) {
				panel.append($('<p>').text(forkText.noTimestamps));
			} else {
				renderPauses(panel, record);
				if (record.puzzle == '333' && time[0][0] >= 0) {
					renderStages(panel, idx);
				}
			}
		}
		kernel.pushSignal('reqrec', [time, idx]);
		puzzleFactory.popupRecording(time[1], record, panel);
	}

	function MoveCounterHTM() {
		this.clear();
	}

	MoveCounterHTM.prototype.push = function(move) {
		var axis = ~~(move / 3);
		var amask = 1 << axis;
		if (axis % 3 != this.lastMove % 3) {
			this.lastMove = axis;
			this.lastPow = 0;
		}
		this.moveCnt += (this.lastPow & amask) == amask ? 0 : 1;
		this.lastPow |= amask;
		this.moves.push(move);
	}

	MoveCounterHTM.prototype.clear = function() {
		this.lastPow = 0;
		this.lastMove = -3;
		this.moveCnt = 0;
		this.moves = [];
	}

	function MoveCounterLFMC() {
		this.clear();
	}

	MoveCounterLFMC.prototype.push = function(move) {
		var axis = ~~(move / 3);
		var pow = move % 3 + 1;
		if (axis != this.lastAxis) {
			this.lastAxis = axis;
			this.lastPow = 0;
		}
		var newPow = (this.lastPow + pow) % 4;
		var axisCnt = axis >= 6 ? 2 : 1; // slice move counted as 2 moves
		this.moveCnt += (newPow == 0 ? 0 : axisCnt) - (this.lastPow == 0 ? 0 : axisCnt);
		this.lastPow = newPow;
	}

	MoveCounterLFMC.prototype.clear = function() {
		this.lastPow = 0;
		this.lastAxis = -3;
		this.moveCnt = 0;
	}

	function getMoveCnt(sol, metric) {
		if (!Array.isArray(sol)) {
			sol = typeof sol == 'string' ? sol.split(/\s+/) : [];
		}
		var c = new mathlib.CubieCube();
		c.ori = 0;
		var cnter = metric == 'lfmc' ? new MoveCounterLFMC() : new MoveCounterHTM();
		for (var i = 0; i < sol.length; i++) {
			var effMove = c.selfMoveStr(sol[i], false);
			if (effMove != undefined) {
				cnter.push(effMove);
			}
		}
		return cnter.moveCnt;
	}

	function calcRecons(times, method) {
		var record = times && readRecording(times[4]);
		if (!record || record.puzzle != '333' || !record.stamps || times[0][0] < 0) {
			return;
		}
		var solution = record.moves;
		var c = new mathlib.CubieCube();
		c.ori = 0;
		for (var i = solution.length - 1; i >= 0; i--) {
			c.selfMoveStr(solution[i], true);
		}
		c.selfConj();
		var data = []; //[[start, firstMove, end, moveCnt, stepTransCubie, stepMoves, effMoves], [...], ...]
		var cnter = new MoveCounterHTM();
		var startCubieI = new mathlib.CubieCube();
		startCubieI.invFrom(c);
		var tsStart = 0;
		var tsFirst = 0;
		var stepMoves = [];
		var progress = cubeutil.getProgress(c, method);
		for (var i = 0; i < solution.length; i++) {
			var ts = record.stamps[i];
			var effMove = c.selfMoveStr(solution[i], false);
			if (effMove != undefined) {
				tsFirst = Math.min(tsFirst, ts);
				cnter.push(effMove);
				var axis = ~~(effMove / 3);
				stepMoves.push(["URFDLB".charAt(axis % 6) + " 2'".charAt(effMove % 3), ts]);
				if (axis >= 6) { // slice move
					stepMoves.push(["DLBURF".charAt(axis % 6) + "'2 ".charAt(effMove % 3), ts]);
				}
			}
			var curProg = cubeutil.getProgress(c, method);
			if (curProg < progress) {
				var transCubie = new mathlib.CubieCube();
				mathlib.CubieCube.CubeMult(startCubieI, c, transCubie);
				data[--progress] = [tsStart, tsFirst, ts, cnter.moveCnt, transCubie, stepMoves, cnter.moves.slice()];
				while (progress > curProg) {
					data[--progress] = [ts, ts, ts, 0, new mathlib.CubieCube(), [], []];
				}
				startCubieI.invFrom(c);
				tsStart = ts;
				cnter.clear();
				stepMoves = [];
				tsFirst = 1e9;
			}
		}

		if (!data[0]) {
			return;
		}
		for (var i = 0; i < data.length; i++) {
			if (data[i][3] != 1) {
				continue;
			}
			var j = i + 1;
			while (j < data.length && data[j][3] == 0) {
				j++;
			}
			if (j == data.length) {
				break;
			}
			cnter.clear();
			var ts = data[i][2];
			Array.prototype.push.apply(data[j][5], data[i][5]);
			Array.prototype.push.apply(data[j][6], data[i][6]);
			for (var m = 0; m < data[j][6].length; m++) {
				cnter.push(data[j][6][m]);
			}
			for (var m = 0; m < data[i][5].length; m++) {
				data[j][4].selfMoveStr(data[i][5][m][0], false);
			}
			data[j][2] = ts;
			data[j][3] = cnter.moveCnt;
			data[i] = [ts, ts, ts, 0, new mathlib.CubieCube(), [], []];
		}

		var stepCount = cubeutil.getStepCount(method);
		var rawMoves = [];
		for (var i = 0; i < stepCount; i++) {
			rawMoves[i] = (data[i] || [])[5] || [];
		}
		return {
			data: data,
			rawMoves: rawMoves.reverse()
		}
	}

	// data = [[name, insp, exec, turn], ...]
	function renderResult(stepData, tidx, isPercent, scramble, solve, algSolve) {
		var maxSubt = 0;
		var sumSubt = 0;
		var stepSData = [];
		var sDataIdx = [];
		for (var i = 0; i < stepData.length; i++) {
			var subt = stepData[i][1] + stepData[i][2];
			sumSubt += subt;
			var names = stepData[i][0].split('-');
			if (stepSData.length == 0 || stepSData.at(-1)[0] != names[0]) {
				stepSData.push([names[0], 0, 0, 0]);
			}
			sDataIdx[i] = stepSData.length - 1;
			var lData = stepSData.at(-1);
			for (var j = 1; j < 4; j++) {
				lData[j] += stepData[i][j];
			}
			maxSubt = Math.max(lData[1] + lData[2], maxSubt);
		}

		var trTpl =
			'<tr style="{0}" data="{1}"><td rowspan=2 class="{8}" style="padding-bottom:0;padding-top:0;">{1}</td><td colspan=4 style="padding:0;">' +
			'<span class="cntbar sty2" style="height:0.2em;float:left;border:none;width:{2}%;">&nbsp;</span>' +
			'<span class="cntbar" style="height:0.2em;float:left;border:none;width:{3}%;">&nbsp;</span></td></tr>' +
			'<tr style="{0}" data="{1}">' +
			'<td style="padding-bottom:0;padding-top:0;">{4}</td>' +
			'<td style="padding-bottom:0;padding-top:0;">{5}</td>' +
			'<td style="padding-bottom:0;padding-top:0;">{6}</td>' +
			'<td style="padding-bottom:0;padding-top:0;">{7}</td>' +
			'</tr>';

		var str = [];
		var totIns = 0;
		var totExec = 0;
		var totMov = 0;
		var curSIdx = -1;
		for (var i = 0; i < stepData.length; i++) {
			var val = stepData[i];
			totIns += val[1];
			totExec += val[2];
			totMov += val[3];
			var isSuperStep = sDataIdx[i] == sDataIdx[i + 1] && sDataIdx[i] != sDataIdx[i - 1];
			if (isSuperStep) {
				curSIdx = sDataIdx[i];
				var sval = stepSData[curSIdx];
				str.push($.format(trTpl, [
					'',
					sval[0],
					sval[1] / maxSubt * 100,
					sval[2] / maxSubt * 100,
					isPercent ? Math.round(sval[1] / sumSubt * 1000) / 10 + '%' : kernel.pretty(sval[1]),
					isPercent ? Math.round(sval[2] / sumSubt * 1000) / 10 + '%' : kernel.pretty(sval[2]),
					Math.round(sval[3] * 10) / 10,
					sval[3] > 0 && sval[1] + sval[2] > 0 ? Math.round(sval[3] / (sval[1] + sval[2]) * 10000 ) / 10 : 'N/A',
					'click sstep'
				]));
			}
			str.push($.format(trTpl, [
				sDataIdx[i] == curSIdx ? 'display:none;' : '',
				val[0],
				val[1] / maxSubt * 100,
				val[2] / maxSubt * 100,
				isPercent ? Math.round(val[1] / sumSubt * 1000) / 10 + '%' : kernel.pretty(val[1]),
				isPercent ? Math.round(val[2] / sumSubt * 1000) / 10 + '%' : kernel.pretty(val[2]),
				Math.round(val[3] * 10) / 10,
				val[3] > 0 && val[1] + val[2] > 0 ? Math.round(val[3] / (val[1] + val[2]) * 10000 ) / 10 : 'N/A',
				['oll', 'pll', 'zbll'].indexOf(val[0]) != -1 ? 'click' : ''
			]));
		}
		var endTr = $('<tr>').append(tidx ? $('<td>').append(requestBack) : $('<td style="padding:0;">').append(rangeSelect),
			'<td>' + (isPercent ? Math.round(totIns / sumSubt * 1000) / 10 + '%' : kernel.pretty(totIns)) + '</td>' +
			'<td>' + (isPercent ? Math.round(totExec / sumSubt * 1000) / 10 + '%' : kernel.pretty(totExec)) + '</td>',
			$('<td>').append((scramble || solve) ? reconsClick : Math.round(totMov * 10) / 10),
			'<td>' + (totMov > 0 && totIns + totExec > 0 ? Math.round(totMov / (totIns + totExec) * 10000 ) / 10 : 'N/A') + '</td>');
		table.empty().append(tableTh);
		tableTh.after(str.join(''), endTr);
		rangeSelect.rechg(procClick);
		methodSelect.rechg(procClick);
		table.reclk(procClick);
		requestBack.text('No.' + tidx);
		if (scramble || solve) {
			reconsClick.children('.exturl').text(Math.round(totMov * 10) / 10).reclk(function() {
				puzzleFactory.popupReplay(scramble, solve, '333', algSolve);
			});
		}
	}

	function renderEmpty(isRequest) {
		table.empty().append(tableTh);
		tableTh.after(
			$('<tr>').append(
				isRequest ? $('<td>').append(requestBack) : $('<td style="padding:0;">').append(rangeSelect),
				'<td colspan=4>' + TOOLS_RECONS_NODATA + '</td>')
		);
		rangeSelect.rechg(procClick);
		methodSelect.rechg(procClick);
		table.reclk(procClick);
		requestBack.text(isRequest ? 'No.' + (requestedIdx + 1) : '---');
	}

	function execFunc(fdiv, signal) {
		if (!(isEnable = (fdiv != undefined))) {
			return;
		}
		if (/^scr/.exec(signal)) {
			return;
		}
		fdiv.empty().append(div.append(summary, table));
		update();
	}

	function reqRecons(signal, value) {
		if (!isEnable) {
			return;
		}
		var method = methodSelect.val() || 'cf4op';
		var isPercent = method.endsWith('%');
		method = method.replace('%', '');
		requestedIdx = value[1];
		var times = value[0];
		var rec = stats.getExtraInfo('recons_' + method, requestedIdx);
		if (!rec) {
			renderEmpty(true);
			return;
		}
		var data = rec.data;
		var steps = cubeutil.getStepNames(method);
		var stepData = [];
		for (var i = steps.length - 1; i >= 0; i--) {
			var curData = data[i] || [0, 0, 0, 0];
			stepData.push([steps[i], curData[1] - curData[0], curData[2] - curData[1], curData[3]]);
		}
		var algSolve = cubeutil.getPrettyReconstruction(rec.rawMoves, method).prettySolve;
		renderResult(stepData, requestedIdx + 1, isPercent, times[1], times[4] && times[4][0], algSolve);
	}

	function update() {
		if (!isEnable) {
			return;
		}
		requestedIdx = undefined;
		var nsolv = stats.getTimesStatsTable().timesLen;
		renderSummary(nsolv);
		var nrec = rangeSelect.val();
		if (nrec == 'single') {
			nrec = Math.min(1, nsolv);
		} else if (nrec == 'mo5') {
			nrec = Math.min(5, nsolv);
		} else if (nrec == 'mo12') {
			nrec = Math.min(12, nsolv);
		} else if (nrec == 'mo100') {
			nrec = Math.min(100, nsolv);
		} else {
			nrec = nsolv;
		}
		if (!nrec) {
			renderEmpty(false);
			return;
		}
		var method = methodSelect.val() || 'cf4op';
		var isPercent = method.endsWith('%');
		method = method.replace('%', '');
		var steps = cubeutil.getStepNames(method);
		var nvalid = 0;
		var stepData = [];
		for (var s = nsolv - 1; s >= nsolv - nrec; s--) {
			var rec = stats.getExtraInfo('recons_' + method, s);
			if (!rec) {
				continue;
			}
			var data = rec.data;
			nvalid++;
			for (var i = steps.length - 1; i >= 0; i--) {
				var curData = data[i] || [0, 0, 0, 0];
				var sidx = steps.length - i - 1;
				stepData[sidx] = stepData[sidx] || [steps[i], 0, 0, 0];
				stepData[sidx][1] += curData[1] - curData[0];
				stepData[sidx][2] += curData[2] - curData[1];
				stepData[sidx][3] += curData[3];
			}
		}
		if (nvalid == 0) {
			renderEmpty(false);
			return;
		}
		for (var i = 0; i < steps.length; i++) {
			stepData[i][1] /= nvalid;
			stepData[i][2] /= nvalid;
			stepData[i][3] /= nvalid;
		}
		if (nrec == 1) {
			var time = stats.timesAt(nsolv - 1);
			var algSolve = cubeutil.getPrettyReconstruction(rec.rawMoves, method).prettySolve;
			renderResult(stepData, null, isPercent, time[1], time[4] && time[4][0], algSolve);
		} else {
			renderResult(stepData, null, isPercent);
		}
	}

	var casesDialogContent = $('<div>').css('padding', '1em');
	var casesDataLink = $('<a>').css('display', 'none');
	var casesDialog = $('<div>').append(casesDialogContent, casesDataLink);

	function exportCaseStatsData() {
		var [method, data] = caseStat.update();
		data = data.map(function (c) {
			return {
				caseId: c[0],
				caseName: c[1],
				count: c[2],
				inspPct: Number(c[3]),
				execPct: Number(c[4]),
				insp: Number(c[5]),
				exec: Number(c[6]),
				turns: Number(c[7]),
				tps: Number(c[8]),
				caseImage: c[9]
			}
		});
		var blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
		var url = URL.createObjectURL(blob);
		casesDataLink.attr({
			href: url,
			download: method + '_cases_stats.json'
		}).get(0).click();
		setTimeout(function () {
			URL.revokeObjectURL(blob);
		}, 5000);
		return false;
	}

	function showCasesDialog(method) {
		kernel.setProp('rcCaseMthd', (method == 'ZBLL' ? 'cf3zb_' : 'cf4op_') + method);
		caseStat.execFunc(casesDialogContent);
		var onCloseDialog = function () {
			caseStat.execFunc();
		}
		kernel.showDialog([casesDialog, onCloseDialog, undefined, onCloseDialog, [EXPORT_TOFILE, exportCaseStatsData]], 'casestats', TOOLS_RECONS_CASESSTAT, undefined, 'noScrollBar');
	}

	function procClick(e) {
		if (e.type == 'change') {
			kernel.setProp('rcMthd', methodSelect.val());
			if (requestedIdx != undefined && e.target == methodSelect[0]) {
				return reqRecons('reqrec', [stats.timesAt(requestedIdx), requestedIdx]);
			}
			update();
			return;
		}
		var target = $(e.target);
		if (['oll', 'pll', 'zbll'].indexOf(target.text()) != -1) {
			return showCasesDialog(target.text().toUpperCase());
		}
		if (!target.is('.click') || target.is('.exturl')) {
			return;
		}
		if (!target.is('.sstep')) {
			update();
			return;
		}
		var obj = target.parent();
		var prefix = obj.attr('data') + '-';
		obj = obj.next().next();
		while (obj && obj.attr('data').startsWith(prefix)) {
			obj.toggle();
			obj = obj.next();
		}
	}

	function substepMetric(method, start, end, times, idx) {
		var rec = stats.getExtraInfo('recons_' + method, idx);
		if (!rec) {
			return -1;
		}
		var startTime = (rec.data[start[0]] || [0, 0, 0, 0])[start[1]];
		var endTime = (rec.data[end[0]] || [0, 0, 0, 0])[end[1]];
		return endTime - startTime;
	}

	function cumStepMetric(method, isInsp, times, idx) {
		var rec = stats.getExtraInfo('recons_' + method, idx);
		if (!rec) {
			return -1;
		}
		var ret = 0;
		for (var i = 0; i < rec.data.length; i++) {
			var stepData = rec.data[i] || [0, 0, 0, 0];
			ret += isInsp ? stepData[1] - stepData[0] : stepData[2] - stepData[1];
		}
		return ret;
	}

	$(function() {
		if (typeof tools != "undefined") {
			tools.regTool('recons', TOOLS_RECONS + '>' + TOOLS_RECONS_SUB.split('|')[0], execFunc);
		}
		kernel.regListener('recons', 'reqrec', reqRecons);
		var ranges = ['single', 'mo5', 'mo12', 'mo100', 'all'];
		for (var i = 0; i < ranges.length; i++) {
			rangeSelect.append('<option value="' + ranges[i] + '">' + ranges[i] + '</option>');
		}
		var methods = [['cf4op', 'cfop'], ['roux', 'roux'], ['cf3zb', 'cfzb']];
		for (var i = 0; i < methods.length; i++) {
			methodSelect.append('<option value="' + methods[i][0] + '">' + methods[i][1] + '</option>');
			methodSelect.append('<option value="' + methods[i][0] + '%">' + methods[i][1] + '%</option>');
		}
		methodSelect.val(kernel.getProp('rcMthd', 'cf4op'));

	});

	(function() {
		stats.regUtil('recons', update);
		stats.regExtraInfo('recordMetrics', time => solveMetrics(time, readRecording(time[4])));
		stats.regExtraInfo('recons_n', (times) => calcRecons(times, 'n'));
		stats.regExtraInfo('recons_cf4op', (times) => calcRecons(times, 'cf4op'));
		stats.regExtraInfo('recons_roux', (times) => calcRecons(times, 'roux'));
		stats.regExtraInfo('recons_cf3zb', (times) => calcRecons(times, 'cf3zb'));
		stats.regExtraInfo('recons_cfop_ct',
			substepMetric.bind(null, 'cf4op', [6, 0], [6, 2]),
			['cross ' + STATS_TIME, kernel.pretty]);
		stats.regExtraInfo('recons_cfop_ft',
			substepMetric.bind(null, 'cf4op', [5, 0], [2, 2]),
			['F2L ' + STATS_TIME, kernel.pretty]);
		stats.regExtraInfo('recons_cfop_ot',
			substepMetric.bind(null, 'cf4op', [1, 0], [1, 2]),
			['OLL ' + STATS_TIME, kernel.pretty]);
		stats.regExtraInfo('recons_cfop_pt',
			substepMetric.bind(null, 'cf4op', [0, 0], [0, 2]),
			['PLL ' + STATS_TIME, kernel.pretty]);
		stats.regExtraInfo('recons_cfop_it',
			cumStepMetric.bind(null, 'cf4op', true),
			['CFOP ' + titleStr[0], kernel.pretty]);
		stats.regExtraInfo('recons_cfop_et',
			cumStepMetric.bind(null, 'cf4op', false),
			['CFOP ' + titleStr[1], kernel.pretty]);
		stats.regExtraInfo('mvcnt_htm', function(times, idx) {
			return (!times || !times[4]) ? -1 : getMoveCnt(times[4][0]);
		}, ['HTM', function(val) {
			return "" + (val >= 0 ? val.toFixed(kernel.getProp('useMilli') ? 3 : 2).replace(/\.?0+$/, '') : 'N/A');
		}, function(val) {
			return "" + (val >= 0 ? val.toFixed(kernel.getProp('useMilli') ? 3 : 2) : 'N/A');
		}]);
		stats.regExtraInfo('recons_n_fps', function(times, idx) {
			var moveCnt = stats.getExtraInfo('mvcnt_htm', idx);
			if (!moveCnt || moveCnt == -1 || times[0][0] < 0) {
				return -1;
			}
			return 1e9 - moveCnt / Math.max(1, times[0][1]) * 1000;
		}, ['FPS', function(val) {
			return "" + (val > 0 ? (1e9 - val).toFixed(kernel.getProp('useMilli') ? 3 : 2) : 'N/A');
		}]);
		stats.regExtraInfo('mvcnt_lfmc', function(times, idx) {
			return (!times || !times[4]) ? -1 : getMoveCnt(times[4][0], 'lfmc');
		}, ['Linear FMC', function(val) {
			return "" + (val >= 0 ? val.toFixed(kernel.getProp('useMilli') ? 3 : 2).replace(/\.?0+$/, '') : 'N/A');
		}, function(val) {
			return "" + (val >= 0 ? val.toFixed(kernel.getProp('useMilli') ? 3 : 2) : 'N/A');
		}]);
	})();

	return {
		openSolve: openSolve,
		readRecording: readRecording,
		calcRecons: calcRecons,
		getMoveCnt: getMoveCnt
	}
});

var caseStat = execMain(function() {
	var isEnable;
	var titleStr = TOOLS_RECONS_TITLE.split('|');

	var div = $('<div style="font-size:0.9em;">');
	var table = $('<table class="table">');
	var methodStepSelect = $('<select>');
	var tableTh = $('<tr>').append(
		$('<th>').attr('colspan', 2).css('padding', '0').append(methodStepSelect),
		$('<th>').addClass('click').attr('data-sort-column', 2).append('N'),
		$('<th>').addClass('click').attr('data-sort-column', 5).append(titleStr[0]),
		$('<th>').addClass('click').attr('data-sort-column', 6).append(titleStr[1]),
		$('<th>').addClass('click').attr('data-sort-column', 7).append(titleStr[2]),
		$('<th>').addClass('click').attr('data-sort-column', 8).append(titleStr[3])
	);
	var steps = {
		cf4op_PLL: { method: 'cf4op', step: 'PLL', type: 'pll', stage: 0 },
		cf4op_OLL: { method: 'cf4op', step: 'OLL', type: 'oll', stage: 1 },
		cf3zb_ZBLL: { method: 'cf3zb', step: 'ZBLL', type: 'zbll', stage: 0 }
	};

	function update() {
		if (!isEnable) {
			return;
		}
		var nsolv = stats.getTimesStatsTable().timesLen;
		var nrec = nsolv;
		var methodStep = methodStepSelect.val() || 'cf4op_PLL';
		var cfg = steps[methodStep] || steps.cf4op_PLL;
		var names = scrMgr.getExtra(cfg.type, 0);
		var imgGen = scrMgr.getExtra(cfg.type, 2);
		var nvalid = 0;
		var caseCnts = [];
		for (var s = nsolv - 1; s >= nsolv - nrec; s--) {
			var caseData = stats.getExtraInfo('recons_' + methodStep, s);
			if (!caseData) {
				continue;
			}
			nvalid++;
			var cur = caseData[0];
			caseCnts[cur] = caseCnts[cur] || [0, 0, 0, 0];
			var cumData = [1].concat(caseData.slice(1));
			for (var i = 0; i < 4; i++) {
				caseCnts[cur][i] += cumData[i];
			}
		}

		table.empty().append(tableTh.reclk(procHeaderClick));

		var maxSubt = 0;
		for (var i = 0; i < names.length; i++) {
			if (!caseCnts[i]) {
				continue;
			}
			maxSubt = Math.max(maxSubt, (caseCnts[i][1] + caseCnts[i][2]) / caseCnts[i][0]);
		}

		var trdata = [];
		for (var i = 0; i < names.length; i++) {
			if (!caseCnts[i]) {
				continue;
			}
			var caseCnt = caseCnts[i];
			trdata.push([
				i,
				names[i],
				caseCnt[0],
				caseCnt[1] / caseCnt[0] / maxSubt * 100,
				caseCnt[2] / caseCnt[0] / maxSubt * 100,
				kernel.pretty(caseCnt[1] / caseCnt[0]),
				kernel.pretty(caseCnt[2] / caseCnt[0]),
				Math.round(caseCnt[3] / caseCnt[0] * 10) / 10,
				Math.round(caseCnt[3] / (caseCnt[1] + caseCnt[2]) * 10000) / 10
			]);
		}

		var sortCol = kernel.getProp('rcCaseSortCol', 2);
		var sortDir = kernel.getProp('rcCaseSortDir', 'desc');
		trdata.sort(function (a, b) {
			if (sortDir == 'desc') [a, b] = [b, a];
			return a[sortCol] - b[sortCol];
		});

		var barClasses = ['sty2', ''];
		for (var row of trdata) {
			row.push(trainStat.renderCaseRow(table, row, imgGen, barClasses).attr('src'));
		}
		methodStepSelect.rechg(procMethodChange);
		if (nvalid == 0) {
			tableTh.after('<tr><td colspan=7>' + TOOLS_RECONS_NODATA + '</td></tr>');
			return [cfg.step, []];
		}
		return [cfg.step, trdata];
	}

	function procMethodChange(e) {
		kernel.setProp('rcCaseMthd', methodStepSelect.val());
		update();
	}

	function procHeaderClick(e) {
		var sortCol = $(e.target).data('sort-column');
		if (sortCol) {
			var prevSortCol = kernel.getProp('rcCaseSortCol');
			kernel.setProp('rcCaseSortCol', sortCol);
			if (prevSortCol == sortCol) {
				kernel.setProp('rcCaseSortDir', kernel.getProp('rcCaseSortDir') == 'desc' ? 'asc' : 'desc');
			}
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
		methodStepSelect.val(kernel.getProp('rcCaseMthd', 'cf4op_PLL'));
		update();
	}

	var c;

	function calcCaseExtra(cfg, time, idx) {
		var rec = stats.getExtraInfo('recons_' + cfg.method, idx);
		if (!rec) {
			return;
		}
		var data = rec.data;
		var sdata = data[cfg.stage];
		if (!sdata) {
			return;
		}
		c = c || new mathlib.CubieCube();
		c.invFrom(sdata[4]);
		var facelet = c.toFaceCube();
		var cur = scrMgr.identCase(cfg.type, facelet, { input: 'facelet' });
		return [cur, sdata[1] - sdata[0], sdata[2] - sdata[1], sdata[3]];
	}

	$(function() {
		if (typeof tools != "undefined") {
			tools.regTool('casestat', TOOLS_RECONS + '>' + TOOLS_RECONS_SUB.split('|')[1], execFunc);
		}
		stats.regUtil('casestat', update);
		Object.keys(steps).forEach((methodStep) => {
			var cfg = steps[methodStep];
			methodStepSelect.append(`<option value="${methodStep}">${cfg.step}</option>`);
			stats.regExtraInfo(`recons_${methodStep}`, calcCaseExtra.bind(null, cfg));
		});
	});

	return {
		execFunc: execFunc,
		update: update
	}

});

var scatter = execMain(function() {
	var canvas = $('<canvas>'), ctx;
	var scatterDiv = $('<div style="text-align:center">');
	var methodSelect = $('<select>');
	var slowSpan = $('<span style="font-size:0.8em;">');

	var isEnable = false;

	var offx = 0,
		offy = 0;
	var width, height;

	var offtx = 0;
	var amptx = 1;
	var offty = 0;
	var ampty = 1;

	function renderEmpty() {
		slowSpan.html(TOOLS_RECONS_NODATA);
		methodSelect.rechg(procClick);
		scatterDiv.hide();
	}

	function renderRecons(times, method) {
		if (!times || !times[4]) {
			return renderEmpty();
		}
		var rec = recons.calcRecons(times, method);
		if (!rec) {
			return renderEmpty();
		}
		scatterDiv.show();
		ctx = canvas[0].getContext('2d');
		var imgSize = kernel.getProp('imgSize') / 10;
		width = 50;
		canvas.width(8 * imgSize * 1.2 + 'em');
		canvas.height(4 * imgSize * 1.2 + 'em');
		canvas.attr('width', 8 * width + 1);
		canvas.attr('height', 4 * width + 5);
		height = 4 * width;
		width = 8 * width;

		var finalTime = rec.data[0][2];
		var moveLen = 0;
		for (var i = 0; i < rec.data.length; i++) {
			moveLen += rec.data[i][5].length;
		}
		var avgGap = finalTime / (moveLen - 1);
		fill([0, 1, 1, 0, 0], [0, 0, 1, 1, 0], '#fff');
		var curMoveIdx = 0;
		var lastTime = 0;
		var xs = [];
		var ys = [];
		var arcs = [];
		var slow0 = 0;
		var slow1 = 0;
		for (var i = rec.data.length - 1; i >= 0; i--) {
			var substep = rec.data[i];
			for (var j = 0; j < substep[5].length; j++) {
				ys.push(curMoveIdx / (moveLen - 1));
				xs.push(substep[5][j][1] / finalTime);
				curMoveIdx++;
				if (xs.length > 1) {
					ctx.lineWidth = 3;
					var col = '#888';
					if (xs[1] - xs[0] > 3 / (moveLen - 1)) {
						col = '#f00';
						slow0 += xs[1] - xs[0];
					} else if (xs[1] - xs[0] > 2 / (moveLen - 1)) {
						col = '#00f';
						slow1 += xs[1] - xs[0];
					}
					plot(xs, ys, col);
					xs = xs.slice(xs.length - 1);
					ys = ys.slice(ys.length - 1);
				}
			}
			if (i != 0) {
				arcs.push([xs[0] * (width - offx) + offx, (1 - ys[0]) * (height - offy) + offy]);
			}
		}
		for (var i = 0; i < arcs.length; i++) {
			ctx.strokeStyle = '#000';
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.arc(arcs[i][0], arcs[i][1], 4, 0, 2 * Math.PI);
			ctx.stroke();
			ctx.closePath();
		}
		var spanT = '<span style="color:$">$</span>';
		slowSpan.html(' ' + 
			spanT.replace('$', '#f00').replace('$', kernel.pretty(slow0 * finalTime)) + ' ' + 
			spanT.replace('$', '#00f').replace('$', kernel.pretty(slow1 * finalTime)) + ' ' + 
			spanT.replace('$', '#888').replace('$', kernel.pretty((1 - slow0 - slow1) * finalTime))
		);
	}

	function updateScatter() {
		if (!isEnable || !canvas[0].getContext) {
			return;
		}
		var nsolv = stats.getTimesStatsTable().timesLen;
		renderRecons(stats.timesAt(nsolv - 1), methodSelect.val() || 'cf4op');
	}

	function reqRecons(signal, value) {
		if (!isEnable || !canvas[0].getContext) {
			return;
		}
		renderRecons(value[0], methodSelect.val() || 'cf4op');
	}

	function plot(x, y, color) {
		ctx.strokeStyle = color;
		ctx.beginPath();
		for (var i = 0; i < x.length; i++) {
			x[i] = (x[i] - offtx) / amptx;
			y[i] = (y[i] - offty) / ampty;
		}
		ctx.moveTo(x[0] * (width - offx) + offx, (1 - y[0]) * (height - offy) + offy);
		for (var i = 1; i < x.length; i++) {
			ctx.lineTo(x[i] * (width - offx) + offx, (1 - y[i]) * (height - offy) + offy);
		}
		ctx.stroke();
		ctx.closePath();
	}

	function fill(x, y, color) {
		ctx.fillStyle = color;
		ctx.beginPath();
		ctx.moveTo(x[0] * (width - offx) + offx, (1 - y[0]) * (height - offy) + offy);
		for (var i = 1; i < x.length; i++) {
			ctx.lineTo(x[i] * (width - offx) + offx, (1 - y[i]) * (height - offy) + offy);
		}
		ctx.fill();
		ctx.closePath();
	}

	var curAdj = 'x';

	function procClick(e) {
		if (e.type == 'change') {
			return updateScatter();
		}
		var target = $(e.target);
		if (!target.hasClass('click')) {
			return;
		}
		var key = target.attr('data');
		if (key == 'x') {
			curAdj = 'y';
			target.attr('data', 'y');
			target.html('\ue80d');
			return;
		} else if (key == 'y') {
			curAdj = 'x';
			target.attr('data', 'x');
			target.html('\ue80e');
			return;
		}
		var off = {'p': 1, 'm': -1}[key] || 0;
		var amp = {'l': Math.sqrt(0.5), 's': Math.sqrt(2)}[key] || 1;
		if (curAdj == 'x') {
			offtx += off * amptx * 0.25 + amptx * (1 - amp) / 2;
			amptx *= amp;
			amptx = Math.min(Math.max(amptx, 0.1), 1.0);
			offtx = Math.min(Math.max(offtx, 0), 1 - amptx);
		} else {
			offty += off * ampty * 0.25 + ampty * (1 - amp) / 2;
			ampty *= amp;
			ampty = Math.min(Math.max(ampty, 0.1), 1.0);
			offty = Math.min(Math.max(offty, 0), 1 - ampty);
		}
		updateScatter();
	}

	function execFunc(fdiv, signal) {
		if (!(isEnable = (fdiv != undefined))) {
			return;
		}
		if (/^scr/.exec(signal)) {
			return;
		}
		var span = '<span class="click" data="%" style="font-family: iconfont, Arial;display:inline-block;width:2em;">$</span>';
		fdiv.empty().append(methodSelect, slowSpan, scatterDiv.empty().append(canvas
/*		, '<br>', [
			span.replace('$', '\ue80e').replace('%', 'x'),
			span.replace('$', '&lt;').replace('%', 'p'),
			span.replace('$', '&gt;').replace('%', 'm'),
			span.replace('$', '\ue80f').replace('%', 'l'),
			span.replace('$', '\ue810').replace('%', 's')
		].join('')
*/		).reclk(procClick));
		methodSelect.rechg(procClick);
		updateScatter();
	}

	$(function() {
		if (typeof tools != "undefined") {
			if (canvas[0].getContext) {
				tools.regTool('scatter', TOOLS_RECONS + '>' + TOOLS_RECONS_SUB.split('|')[2], execFunc);
			}
		}
		stats.regUtil('scatter', updateScatter);
		kernel.regListener('scatter', 'reqrec', reqRecons);
		var methods = [['cf4op', 'cfop'], ['roux', 'roux'], ['cf3zb', 'cfzb']];
		for (var i = 0; i < methods.length; i++) {
			methodSelect.append('<option value="' + methods[i][0] + '">' + methods[i][1] + '</option>');
		}
	});

	return {
		update: updateScatter
	}

});
