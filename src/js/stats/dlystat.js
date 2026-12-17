"use strict";

execMain(function() {
	var dlyOStr1 = TOOLS_DLYSTAT_OPT1.split('|');
	var dateSelect = $('<select>');
	for (var i = 0; i < 4; i++) {
		dateSelect.append($('<option>').val('dwmy'.charAt(i)).html(dlyOStr1[i]));
	}
	dateSelect.val('d');

	var sodSelect = $('<select>');
	for (var i = 0; i < 24; i++) {
		var hh = ('0' + i).slice(-2) + ':00';
		sodSelect.append($('<option>').val(i).html(hh));
	}

	var dlyOStr2 = TOOLS_DLYSTAT_OPT2.split('|');
	var sowSelect = $('<select>');
	for (var i = 0; i < 7; i++) {
		sowSelect.append($('<option>').val((i + 3) % 7).html(dlyOStr2[i]));
	}
	sowSelect.val(3);

	var tableStat = [];
	var idxPrev = 0;
	var n_col = 3;

	var nextTd = $('<td class="click">').html('&gt;');
	var prevTd = $('<td class="click">').html('&lt;');
	var incTd = $('<td class="click">').html('+');
	var decTd = $('<td class="click">').html('-');

	function getPidx(timestamp, period, offset, sow) {
		timestamp -= offset;
		var date = new Date(timestamp * 1000);
		switch (period) {
			case 'd':
				return ~~(timestamp / 86400);
			case 'w':
				return ~~((timestamp / 86400 - sow) / 7);
			case 'm':
				return date.getFullYear() * 12 + date.getMonth();
			case 'y':
				return date.getFullYear();
		}
	}

	function pidx2str(pidx, period, offset, sow) {
		switch (period) {
			case 'd':
				return mathlib.time2str(pidx * 86400 + offset, '%Y-%M-%D');
			case 'w':
				return mathlib.time2str((pidx * 7 + sow) * 86400 + offset, 'Start@ %Y-%M-%D');
			case 'm':
				return ~~(pidx / 12) + "-" + ("0" + (pidx % 12 + 1)).slice(-2);
			case 'y':
				return "" + pidx;
		}
	}

	function getSessionIdxList() {
		var idxs = [];
		for (var i = 0, sessionN = ~~kernel.getProp('sessionN'); i < sessionN; i++) {
			idxs.push(stats.getSessionManager().rank2idx(i + 1));
		}
		return idxs;
	}

	function genPeriodStat(idxs, getBucket) {
		var loadproc = Promise.resolve();
		var ret = {};
		for (var i = 0; i < idxs.length; i++) {
			loadproc = loadproc.then((function(idx) {
				return storage.get(idx).then(function(newTimes) {
					var sessionStat = {};
					for (var j = 0; j < newTimes.length; j++) {
						var ts = newTimes[j][3];
						if (!ts) {
							continue;
						}
						var bucket = getBucket(ts);
						if (bucket == null) {
							continue;
						}
						sessionStat[bucket] = sessionStat[bucket] || [0, 0];
						sessionStat[bucket][0] += 1;
						sessionStat[bucket][1] += newTimes[j][0][0] != -1;
					}
					ret[idx] = sessionStat;
				});
			}).bind(undefined, idxs[i]));
		}
		return loadproc.then(function() {
			return ret;
		});
	}

	function procClick(e) {
		var val = $(e.target).html();
		if (val == '&gt;') {
			idxPrev--;
		} else if (val == '&lt;') {
			idxPrev = Math.min(idxPrev + 1, 0);
		} else if (val == '+') {
			n_col++;
		} else if (val == '-') {
			n_col = Math.max(1, n_col - 1);
		}
		genTable();
	}

	function genTable() {
		if (!tableEnabled) {
			return;
		}
		var period = dateSelect.val();
		var offset = sodSelect.val() * 3600 + (new Date().getTimezoneOffset() * 60);
		var sow = ~~sowSelect.val();
		var curPidx = getPidx(+new Date / 1000, period, offset, sow);
		var table = $('<table class="table">');
		var dlyStr = TOOLS_DLYSTAT1.split('|');
		toolDiv.empty().append(
			dlyStr[0], dateSelect.unbind('change').change(updateTable),
			' ' + dlyStr[1], sodSelect.unbind('change').change(updateTable),
			' ' + dlyStr[2], sowSelect.unbind('change').change(updateTable),
			'<br>', table);
		var sessionData = JSON.parse(kernel.getProp('sessionData'));
		var rankIdx = getSessionIdxList();

		var tr0 = $('<tr>').append(prevTd.unbind('click').click(procClick), nextTd.unbind('click').click(procClick));
		var tr1 = $('<tr>').append(incTd.unbind('click').click(procClick), decTd.unbind('click').click(procClick));
		for (var i = 0; i < n_col; i++) {
			tr0.append($('<td rowspan=2>').html(pidx2str(curPidx - i + idxPrev, period, offset, sow).replace(' ', '<br>')));
		}
		table.append(tr0, tr1);
		for (var i = 0; i < rankIdx.length; i++) {
			var idx = rankIdx[i];
			if (Object.keys(tableStat[idx] || {}).length == 0) {
				continue;
			}
			var tr = $('<tr>').append($('<td colspan=2>').html(sessionData[idx]['name']));
			for (var j = 0; j < n_col; j++) {
				var data = tableStat[idx][curPidx - j + idxPrev];
				tr.append($('<td>').html(data ? (data[1] + '/' + data[0]) : '-'));
			}
			table.append(tr);
		}
	}

	var tableEnabled = false;
	var tableTag = 0;
	var tableSessionKeys = null;

	function getSessionKeys(isHeat) {
		var idxs = isHeat ? heatIdxList() : getSessionIdxList();
		idxs.sort(function(a, b) {
			return a - b;
		});
		var off = new Date().getTimezoneOffset() * 60;
		if (isHeat) {
			return idxs.join(',') + '|' + off;
		}
		var period = dateSelect.val();
		var sow = period == 'w' ? ~~sowSelect.val() : 0;
		return period + '|' + (sodSelect.val() * 3600 + off) + '|' + sow + '|' + idxs.join(',');
	}

	function updateFunc(isHeat) {
		if (isHeat && heatEnabled) {
			var heatKeys = getSessionKeys(true);
			if (heatKeys == heatSessionKeys) {
				genHeat(heatStat, new Date().getTimezoneOffset() * 60);
				return;
			}
			heatSessionKeys = heatKeys;
			var off = new Date().getTimezoneOffset() * 60;
			var idxs = heatIdxList();
			var tag = ++heatTag;
			genPeriodStat(idxs, function(ts) {
				return ts < 946684800 ? null : Math.floor((ts - off) / 86400);
			}).then(function(ret) {
				if (tag != heatTag) {
					return;
				}
				heatStat = {};
				for (var i = 0; i < idxs.length; i++) {
					var days = ret[idxs[i]] || {};
					for (var day in days) {
						heatStat[day] = (heatStat[day] || 0) + days[day][0];
					}
				}
				genHeat(heatStat, off);
			});
		}
		if (!isHeat && tableEnabled) {
			var tableKeys = getSessionKeys(false);
			if (tableKeys == tableSessionKeys) {
				genTable();
				return;
			}
			tableSessionKeys = tableKeys;
			var curPeriod = dateSelect.val();
			var curOffset = sodSelect.val() * 3600 + (new Date().getTimezoneOffset() * 60);
			var curSow = ~~sowSelect.val();
			var tag = ++tableTag;
			genPeriodStat(getSessionIdxList(), function(ts) {
				return getPidx(ts, curPeriod, curOffset, curSow);
			}).then(function(ret) {
				if (tag != tableTag) {
					return;
				}
				tableStat = ret;
				genTable();
			});
		}
	}

	var updateTable = updateFunc.bind(undefined, false);
	var updateHeat = updateFunc.bind(undefined, true);

	var toolDiv = $('<div style="text-align:center;font-size:0.7em;max-height:20em;overflow-y:auto"></div>');

	var heatEnabled = false;
	var heatTag = 0;
	var heatSessionKeys = null;
	var heatStat = {};
	var heatColors = ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'];
	var heatMonths = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
	var heatDays = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ');
	var heatSelect = $('<select>').change(updateHeat);
	var heatInfo = $('<div style="display:inline-block;vertical-align:middle;margin-left:0.5rem;font-size:0.75rem;line-height:1rem;white-space:nowrap;"></div>');
	var heatWeeks = [];
	var heatMonthTotals = {};
	var heatOff = 0;

	function heatHover(e) {
		var rect = this.getBoundingClientRect();
		if (!rect.width) {
			return;
		}
		var x = (e.clientX - rect.left) * (heatWeeks.length * 0.875 + 2) / rect.width;
		var y = (e.clientY - rect.top) * 7.275 / rect.height;
		var col = Math.floor((x - 0.0625) / 0.875);
		if (col < 0 || col >= heatWeeks.length) {
			return;
		}
		var day = heatWeeks[col];
		var row = Math.floor((y - 1.0875) / 0.875);
		if (row < 0) {
			var ym = mathlib.time2str(day * 86400 + heatOff, '%Y-%M');
			var total = heatMonthTotals[ym] || 0;
			if (total) {
				heatInfo.html(ym + ': ' + total);
			}
			return;
		}
		if (row > 6) {
			return;
		}
		day += row;
		var n = heatStat[day] || 0;
		if (n) {
			heatInfo.html(mathlib.time2str(day * 86400 + heatOff, '%Y-%M-%D') + ': ' + n);
		}
	}

	var heatGrid = $('<div style="overflow-x:auto;overflow-y:hidden;scrollbar-width:none;-ms-overflow-style:none"></div>').on('wheel', function(e) {
		var oe = e.originalEvent || e;
		if (!oe.ctrlKey && Math.abs(oe.deltaY) > Math.abs(oe.deltaX)) {
			this.scrollLeft += oe.deltaY;
			e.preventDefault();
		}
	});
	var heatDiv = toolDiv.clone().append(
		heatSelect, heatInfo, '<br>',
		$('<div style="overflow:hidden;max-width:min(30em, 80vw);height:7.275rem"></div>').append(heatGrid));

	function heatLevel(n) {
		if (!n) {
			return 0;
		}
		return n < 10 ? 1 : n < 30 ? 2 : n < 100 ? 3 : 4;
	}

	function updateHeatSelect() {
		if (!heatEnabled) {
			return;
		}
		var prev = heatSelect.val() || 'cur';
		var sessionData = JSON.parse(kernel.getProp('sessionData'));
		var allIdxs = getSessionIdxList();
		heatSelect.empty().append(
			$('<option>').val('cur').html(TOOLS_DLYHEAT_CURSESSION),
			$('<option>').val('all').html(TOOLS_DLYHEAT_ALLSESSION)
		);
		var scrTypes = [];
		for (var i = 0; i < allIdxs.length; i++) {
			var idx = allIdxs[i];
			var data = sessionData[idx] || {};
			heatSelect.append($('<option>').val('s:' + idx).html(data['name']));
			var scr = (data['opt'] || {})['scrType'] || '333';
			if ($.inArray(scr, scrTypes) == -1) {
				scrTypes.push(scr);
			}
		}
		for (var i = 0; i < scrTypes.length; i++) {
			heatSelect.append($('<option>').val('t:' + scrTypes[i]).html(scramble.getTypeName(scrTypes[i])));
		}
		heatSelect.val(prev);
		if (heatSelect.val() != prev) {
			heatSelect.val('cur');
		}
	}

	function heatIdxList() {
		var filter = heatSelect.val();
		if (filter == 'cur') {
			return [~~kernel.getProp('session')];
		}
		if (filter.charAt(0) == 's') {
			return [~~filter.slice(2)];
		}
		var allIdxs = getSessionIdxList();
		if (filter == 'all') {
			return allIdxs;
		}
		var scrType = filter.slice(2);
		var sessionData = JSON.parse(kernel.getProp('sessionData'));
		return allIdxs.filter(function(idx) {
			var data = sessionData[idx] || {};
			return ((data['opt'] || {})['scrType'] || '333') == scrType;
		});
	}

	function genHeat(stat, off) {
		heatGrid.empty();
		heatWeeks = [];
		heatMonthTotals = {};
		heatOff = off;
		var minDay = Infinity;
		var maxDay = -Infinity;
		for (var key in stat) {
			var dayKey = ~~key;
			if (dayKey < minDay) {
				minDay = dayKey;
			}
			if (dayKey > maxDay) {
				maxDay = dayKey;
			}
			var monthKey = mathlib.time2str(dayKey * 86400 + off, '%Y-%M');
			heatMonthTotals[monthKey] = (heatMonthTotals[monthKey] || 0) + stat[key];
		}
		if (minDay == Infinity) {
			return;
		}
		var startWeek = Math.floor((minDay + 4) / 7);
		var endWeek = Math.floor((maxDay + 4) / 7);
		var cols = endWeek - startWeek + 1;
		var sp = 0.125, cell = 0.75, stride = 0.875, headH = 0.9, labelW = 1.75;
		var svg = new $.svg();
		svg.height = 7.275;
		var fontStyle = {
			'fill': kernel.getProp('col-font') || '#000000',
			'font-family': 'Arial',
			'font-size': '0.75px'
		};
		var lastYear, labelEnd = 0;
		var headers = [];
		for (var col = 0; col < cols;) {
			var wd0 = (startWeek + col) * 7 - 4;
			var mk = mathlib.time2str(wd0 * 86400 + off, '%Y-%M'), span = 0, hasData = false;
			while (col + span < cols) {
				var wd2 = (startWeek + col + span) * 7 - 4;
				if (mathlib.time2str(wd2 * 86400 + off, '%Y-%M') != mk) {
					break;
				}
				for (var r = 0; r < 7; r++) {
					if (stat[wd2 + r]) {
						hasData = true;
					}
				}
				span++;
			}
			if (hasData || heatMonthTotals[mk]) {
				var hx = sp + heatWeeks.length * stride;
				for (var j = 0; j < span; j++) {
					heatWeeks.push((startWeek + col + j) * 7 - 4);
				}
				var year = mk.slice(0, 4);
				var isYear = year != lastYear;
				if (isYear) {
					lastYear = year;
					while (headers.length && hx < labelEnd) {
						headers.pop();
						labelEnd = headers.length ? headers[headers.length - 1][2] : 0;
					}
				}
				if (hx >= labelEnd) {
					var text = isYear ? year : heatMonths[~~mk.slice(5) - 1];
					labelEnd = hx + text.length * 0.45;
					headers.push([hx, text, labelEnd]);
				}
			}
			col += span;
		}
		for (var i = 0; i < headers.length; i++) {
			svg.addText(headers[i][1], [headers[i][0], sp + (headH - 0.75) / 2], fontStyle, 1);
		}
		var outCols = heatWeeks.length;
		svg.width = outCols * stride + 2;
		for (var row = 0; row < 7; row++) {
			var rowY = sp + headH + sp + row * stride;
			for (var c = 0; c < outCols; c++) {
				var day = heatWeeks[c] + row;
				var n = stat[day] || 0;
				var cx = sp + c * stride;
				svg.addPoly([
					[cx, cx + cell, cx + cell, cx],
					[rowY, rowY, rowY + cell, rowY + cell]
				], heatColors[heatLevel(n)], 'none');
			}
			svg.addText(heatDays[row], [sp + outCols * stride + labelW / 2, rowY + cell / 2], fontStyle, 0);
		}
		var img = $('<img>')
			.attr('src', 'data:image/svg+xml;base64,' + btoa(svg.render()))
			.attr('draggable', 'false')
			.attr('style', 'display:block;margin:auto;width:' + svg.width + 'rem;height:' + svg.height + 'rem;')
			.on('mousemove click', heatHover);
		heatGrid.append(img);
		heatGrid[0].scrollLeft = heatGrid[0].scrollWidth;
	}

	function procDlystatProperty(signal, value) {
		if (value[0] == 'sessionData') {
			updateFunc(false);
			updateHeatSelect();
		}
		updateHeat();
	}

	function execFunc(isHeat, fdiv, signal) {
		if (isHeat) {
			heatEnabled = !!fdiv;
			if (!fdiv) {
				heatSessionKeys = null;
			}
		} else {
			tableEnabled = !!fdiv;
			if (!fdiv) {
				tableSessionKeys = null;
			}
		}
		if (!fdiv || /^scr/.exec(signal)) {
			return;
		}
		if (isHeat) {
			fdiv.empty().append(heatDiv);
			updateHeatSelect();
			updateHeat();
		} else {
			fdiv.empty().append(toolDiv);
			updateTable();
		}
	}

	$(function() {
		if (typeof tools != "undefined") {
			tools.regTool('dlyheat', TOOLS_DLYSTAT + '>' + 'Heat Map', execFunc.bind(undefined, true));
			tools.regTool('dlystat', TOOLS_DLYSTAT + '>' + 'Table', execFunc.bind(undefined, false));
		}
		kernel.regListener('dlystat', 'property', procDlystatProperty, /^(sessionData|session)$/);
		stats.regUtil('dlystat', function(msg) {
			if (msg[0] == 'push') {
				var time = stats.timesAt(stats.getTimesStatsList().timesLen - 1);
				var idx = ~~kernel.getProp('session'), off = new Date().getTimezoneOffset() * 60;
				if (tableEnabled) {
					var data = tableStat[idx] = tableStat[idx] || {};
					var bucket = getPidx(time[3], dateSelect.val(), sodSelect.val() * 3600 + off, ~~sowSelect.val());
					data[bucket] = data[bucket] || [0, 0];
					data[bucket][0] += 1;
					data[bucket][1] += time[0][0] != -1;
				}
				if (heatEnabled && $.inArray(idx, heatIdxList()) != -1) {
					var day = Math.floor((time[3] - off) / 86400);
					heatStat[day] = (heatStat[day] || 0) + 1;
				}
			} else {
				tableSessionKeys = null;
				heatSessionKeys = null;
			}
			updateTable();
			updateHeat();
		});
	});
});
