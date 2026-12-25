"use strict";

var onlinecomp = execMain(function() {
	var refreshButton = $('<input type="button">').val(OLCOMP_UPDATELIST);
	var compTable = $('<table class="table" style="width: 100%;">');
	var comps = null;
	var expandedName = null;
	var fetchingKey = null;
	var lastFetchedKey = null;

	function parseJSON(str) {
		try {
			return JSON.parse(str);
		} catch (e) {
			return null;
		}
	}

	function renderTable() {
		compTable.empty();
		if (!comps) {
			return;
		}
		if (comps.length == 0) {
			compTable.append($('<tr>').append($('<td>').text('-')));
			return;
		}
		for (var i = 0; i < comps.length; i++) {
			var comp = comps[i];
			var isExpanded = comp.name == expandedName;
			var dateCell = $('<td style="white-space: nowrap;">').text(comp.date);
			var headCell = $('<td style="text-align: left; white-space: nowrap;">')
				.text((isExpanded ? '\u25be ' : '\u25b8 ') + comp.fullname);
			var headRow = $('<tr class="click">').click(toggleComp.bind(null, comp.name)).append(dateCell, headCell);
			compTable.append(headRow);
			if (!isExpanded) {
				continue;
			}
			for (var j = 0; j < comp.events.length; j++) {
				var evt = comp.events[j];
				var evtCell = $('<td colspan="2" style="text-align: left; padding-left: 1.5em; word-break: break-word;">');
				evtCell.text(evt.name + ' ');
				for (var k = 0; k < evt.buttons.length; k++) {
					evtCell.append(makeScrambleButton(comp, evt.buttons[k]), ' ');
				}
				compTable.append($('<tr>').append(evtCell));
			}
		}
	}

	function makeScrambleButton(comp, btnInfo) {
		var key = comp.name + '|' + btnInfo.raw;
		var span = $('<span class="click">').text(key == fetchingKey ? '...' : btnInfo.label);
		if (key == lastFetchedKey) {
			span.css('font-weight', 'bold');
		}
		span.click(function() {
			fetchScramble(comp, btnInfo.raw, key);
		});
		return span;
	}

	function toggleComp(name) {
		expandedName = expandedName == name ? null : name;
		renderTable();
	}

	function updateCompList() {
		kernel.blur();
		refreshButton.val('...');
		$.post('https://cstimer.net/comp.php', {
			'action': 'list'
		}, function(value) {
			value = parseJSON(value);
			if (!value || !$.isArray(value['data'])) {
				logohint.push(LGHINT_SERVERR);
				return;
			}
			value = value['data'];
			comps = [];
			for (var i = 0; i < value.length; i++) {
				var compFullName = value[i]['fullname'];
				if (!compFullName || compFullName.charAt(0) == '*' || compFullName.charAt(0) == '+') {
					continue;
				}
				var paths = parseJSON(value[i]['value']);
				if (!$.isArray(paths)) {
					continue;
				}
				var events = [];
				for (var j = 0; j < paths.length; j++) {
					var path = paths[j];
					var sep = path.indexOf('|');
					if (sep < 0) {
						continue;
					}
					var eventName = path.slice(0, sep);
					var suffix = path.slice(sep + 1);
					var m = /^R(.+)G(.+)$/.exec(suffix);
					var evt = events[events.length - 1];
					if (!evt || evt.name != eventName) {
						evt = {
							name: eventName,
							buttons: []
						};
						events.push(evt);
					}
					evt.buttons.push({
						raw: path,
						label: m ? 'R' + m[1] + m[2] : suffix
					});
				}
				if (events.length == 0) {
					continue;
				}
				comps.push({
					name: value[i]['name'],
					fullname: compFullName,
					date: mathlib.time2str(~~value[i]['start_time'], '%M-%D'),
					events: events
				});
			}
			var prevExpanded = expandedName;
			lastFetchedKey = null;
			expandedName = null;
			for (var idx = 0; idx < comps.length; idx++) {
				if (comps[idx].name == prevExpanded) {
					expandedName = prevExpanded;
					break;
				}
			}
			if (!expandedName && comps.length > 0) {
				expandedName = comps[0].name;
			}
			renderTable();
		}).error(function() {
			logohint.push(LGHINT_NETERR);
		}).always(function() {
			refreshButton.val(OLCOMP_UPDATELIST);
		});
	}

	function fetchScramble(comp, path, key) {
		if (fetchingKey) {
			return;
		}
		fetchingKey = key;
		renderTable();
		$.post('https://cstimer.net/comp.php', {
			'action': 'scramble',
			'comp': comp.name,
			'path': path
		}, function(value) {
			value = parseJSON(value);
			if (!value || value['retcode'] != 0 || !value['data']) {
				logohint.push((value && value['reason']) || LGHINT_SERVERR);
				return;
			}
			compScrambles = value['data'];
			lastFetchedKey = key;
			if (kernel.getProp('scrType') == 'remoteComp') {
				scramble.refreshRemote();
			} else {
				kernel.setProp('scrType', 'remoteComp');
			}
		}).error(function() {
			logohint.push(LGHINT_NETERR);
		}).always(function() {
			fetchingKey = null;
			renderTable();
		});
	}

	var isInit = false;

	function execFunc(fdiv, e) {
		if (!fdiv || isInit) {
			isInit = !!fdiv;
			return;
		}
		fdiv.empty().append($('<div style="font-size: 0.75em; text-align: center; max-width: 28em;">')
			.append(refreshButton, $('<br>'), compTable));
		refreshButton.reclk(updateCompList);
		renderTable();
		updateCompList();
		isInit = true;
	}

	var compScrambles = [];

	function getScrambles() {
		var ret = compScrambles;
		compScrambles = [];
		return ret.length ? Promise.resolve(ret) : Promise.reject();
	}

	$(function() {
		tools.regTool('onlinecomp', TOOLS_SCRAMBLE + '>' + OLCOMP_OLCOMP, execFunc);
	});

	return {
		getScrambles: getScrambles
	}
});
