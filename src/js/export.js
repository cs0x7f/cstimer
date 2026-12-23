"use strict";

var exportFunc = execMain(function() {
	var exportDiv = $('<div />');
	var exportOauthDiv = $('<div />');
	var exportTable = $('<table class="expOauth expUpDown">');

	var inFile = $('<input type="file" id="file" accept="text/*"/>');
	var outFile = $('<a class="click"/>').html(EXPORT_TOFILE);

	var expString;

	exportTable.append(
		$('<tr>').append(
			$('<td>').append($('<a class="click"/>').html(EXPORT_FROMFILE).click(function() {
				inFile.click();
			})),
			$('<td>').append(outFile))
	);

	function updateExpString() {
		return storage.exportAll().then(function(exportObj) {
			exportObj['properties'] = $.getStorage('properties');
			expString = JSON.stringify(exportObj);
			return expString;
		});
	}

	function importData() {
		var dataobj = null;
		try {
			dataobj = JSON.parse(this.result);
		} catch (e) {
			logohint.push(LGHINT_INVALID);
			return;
		}
		loadData(dataobj);
	}

	function loadData(data) {
		var sessionDelta = 0;
		var solveAdd = 0;
		var solveRm = 0;
		storage.exportAll().then(function(exportObj) {
			for (var sessionIdx = 1; sessionIdx <= ~~kernel.getProp('sessionN'); sessionIdx++) {
				var times = mathlib.str2obj(exportObj['session' + sessionIdx] || []);
				var timesNew = mathlib.str2obj(data['session' + sessionIdx] || []);
				if (times.length != timesNew.length) {
					sessionDelta++;
					solveAdd += Math.max(timesNew.length - times.length, 0);
					solveRm += Math.max(times.length - timesNew.length, 0);
				}
			}
			if ($.confirm(IMPORT_FINAL_CONFIRM
					.replace("%d", sessionDelta)
					.replace("%a", solveAdd)
					.replace("%r", solveRm)
				)) {
				return Promise.resolve();
			} else {
				return Promise.reject();
			}
		}).then(function() {
			if ('properties' in data) {
				var devData = $.getStorage('devData', '{}', true);
				var wcaData = $.getStorage('wcaData', '{}', true);
				var gglData = $.getStorage('gglData', '{}', true);
				var locData = $.getStorage('locData', '{}', true);
				localStorage.clear();
				$.setStorage('devData', devData, true);
				$.setStorage('wcaData', wcaData, true);
				$.setStorage('gglData', gglData, true);
				$.setStorage('locData', locData, true);
				$.setStorage('properties', mathlib.obj2str(data['properties']), true);
				kernel.loadProp();
			}
			storage.importAll(data).then(function() {
				location.reload();
			});
		}, $.noop);
	}

	function importFile(reader) {
		if (this.files.length) {
			var f = this.files[0];
			reader.readAsText(f, "UTF-8")
		}
	}

	function isValidId(id) {
		return id && /^[A-Za-z0-9]+$/.exec(id);
	}

	function getDataId(key1, key2) {
		return ($.getStorage(key1, {}) || {})[key2] || '';
	}

	function withExportExt(key, arg1, arg2, arg3) {
		var run = function() {
			if (key) {
				return window['exportExt'][key](arg1, arg2, arg3);
			}
		};
		if (window['exportExt']) {
			return run();
		}
		extLoader.load().then(run).catch($.noop);
	}

	function showExportDiv() {
		updateExpString().then(function() {
			if (window.Blob) {
				var blob = new Blob([expString], {
					'type': 'text/plain'
				});
				outFile.attr('href', URL.createObjectURL(blob));
				outFile.attr('download', 'cstimer_' + mathlib.time2str(new Date() / 1000, '%Y%M%D_%h%m%s') + '.txt');
			}
			withExportExt('attachExportDiv', exportOauthDiv, exportTable, expString);
			kernel.showDialog([exportDiv, 0, undefined, 0, [EXPORT_ONLYOPT, exportProperties], [EXPORT_ACCOUNT, exportAccounts]], 'export', EXPORT_DATAEXPORT, undefined, 'noScrollBar');
		});
		solvesAfterExport = 0;
	}

	function exportByPrompt(expOpt) {
		var compOpt = LZString.compressToEncodedURIComponent(JSON.stringify(expOpt));
		var ret = $.prompt(EXPORT_CODEPROMPT, compOpt);
		if (!ret || ret == compOpt) {
			return;
		}
		try {
			ret = JSON.parse(LZString.decompressFromEncodedURIComponent(ret));
		} catch (e) {
			return;
		}
		return ret;
	}

	function exportProperties() {
		var data = $.getStorage('properties', {});
		var expOpt = {};
		for (var key in data) {
			if (!key.startsWith('session')) {
				expOpt[key] = data[key];
			}
		}
		var newOpt = exportByPrompt(expOpt);
		if (!newOpt) {
			return false;
		}
		data = $.getStorage('properties', {});
		for (var key in data) {
			if (key.startsWith('session')) {
				newOpt[key] = data[key];
			}
		}
		$.setStorage('properties', newOpt);
		location.reload();
		return false;
	}

	function exportAccounts() {
		var expOpt = {
			'wcaData': $.getStorage('wcaData', undefined, true),
			'gglData': $.getStorage('gglData', undefined, true),
			'locData': $.getStorage('locData', undefined, true)
		};
		var newOpt = exportByPrompt(expOpt);
		if (!newOpt) {
			return false;
		}
		for (var key in expOpt) {
			if (newOpt[key]) {
				$.setStorage(key, newOpt[key], true);
				kernel.pushSignal('export', ['account', key]);
			}
		}
		location.reload();
		return false;
	}

	function procSignal(signal, value) {
		if (value[0] == 'atexpa') {
			if (value[1] == 'id') {
				var id = getDataId('locData', 'id');
				if (!isValidId(id) || value[2] == 'modify') {
					id = $.prompt(EXPORT_USERID, id);
					if (!isValidId(id)) {
						if (id != null) {
							$.alert(EXPORT_INVID);
						}
						kernel.setProp('atexpa', 'a');
						return;
					}
					$.setStorage('locData', { id: id, compid: getDataId('locData', 'compid') });
					kernel.pushSignal('export', ['account', 'locData']);
				}
			} else if (value[1] == 'wca') {
				if (!isValidId(getDataId('wcaData', 'cstimer_token'))) {
					$.alert(EXPORT_LOGINFIRST.split('|')[0]);
					kernel.setProp('atexpa', 'a');
					return;
				}
			} else if (value[1] == 'ggl') {
				if (!getDataId('gglData', 'access_token')) {
					$.alert(EXPORT_LOGINFIRST.split('|')[1]);
					kernel.setProp('atexpa', 'a');
					return;
				}

			}
		}
	}

	var exportTid;
	var exportGen = 0;

	function startBackExport() {
		if (exportTid) {
			clearTimeout(exportTid);
		}
		exportTid = setTimeout(doBackExport, 1000);
	}

	function doBackExport() {
		var atexpa = kernel.getProp('atexpa', 'a');
		if (atexpa == 'n' || atexpa == 'a') {
			return;
		}
		if (atexpa == 'f') {
			var gen = ++exportGen;
			updateExpString().then(function() {
				if (gen != exportGen) {
					return;
				}
				if (window.Blob) {
					var blob = new Blob([expString], {
						'type': 'text/plain'
					});
					var tmpFile = $('<a class="click"/>');
					tmpFile.attr('href', URL.createObjectURL(blob));
					tmpFile.attr('download', 'cstimer_' + mathlib.time2str(new Date() / 1000, '%Y%M%D_%h%m%s') + '.txt');
					tmpFile.appendTo('body');
					tmpFile[0].click();
					tmpFile.remove();
				}
			});
		} else {
			withExportExt('doBackExport');
		}
		exportTid = 0;
		solvesAfterExport = 0;
	}

	var solvesAfterExport = 0;

	function newTimePushed() {
		solvesAfterExport += 1;
		if (solvesAfterExport >= kernel.getProp('atexpi', 100)) {
			var atexpa = kernel.getProp('atexpa', 'a');
			if (atexpa == 'n') {
				return;
			} else if (atexpa == 'a') {
				if (solvesAfterExport % 100 == 0) {
					logohint.push(EXPORT_AEXPALERT.replace('%d', solvesAfterExport));
				}
				return;
			}
			startBackExport();
		}
	}

	$(function() {
		kernel.regListener('export', 'time', newTimePushed);
		kernel.regListener('export', 'property', procSignal, /^atexpa$/);
		kernel.regProp('kernel', 'atexpa', 1, PROPERTY_AUTOEXP, ['a', ['n', 'f', 'id', 'wca', 'ggl', 'a'], PROPERTY_AUTOEXP_OPT.split('|')]);
		kernel.regProp('kernel', 'atexpi', ~1, 'Auto Export Interval (Solves)', [100, [50, 100, 200, 500], ['50', '100', '200', '500']]);
		kernel.regProp('kernel', 'expp', 0, PROPERTY_IMPPREV, [false]);

		kernel.addButton('export', BUTTON_EXPORT, showExportDiv, 2);
		exportDiv.append('<br>', exportTable, exportOauthDiv);
		if (window.FileReader && window.Blob) {
			var reader = new FileReader();
			reader.onload = importData;
			inFile.change(importFile.bind(inFile[0], reader));
		}

		if ($.urlParam('code') || $.hashParam('access_token')) {
			withExportExt();
		}
	});

	return {
		exportProperties: exportProperties,
		isValidId: isValidId,
		getDataId: getDataId,
		showExportDiv: showExportDiv,
		loadData: loadData,
		updateExpString: updateExpString
	};
});
