"use strict";

var extLoader = execMain(function() {
	var url = 'js/cstimer_ext.js';
	var state = 0;
	var waiters = [];

	function isLoaded() {
		return state == 2 || (typeof window != 'undefined' && window.twistyjs != undefined);
	}

	function drain(err) {
		var list = waiters;
		waiters = [];
		if (err && typeof logohint != 'undefined') {
			logohint.push(LGHINT_NETERR);
		}
		for (var i = 0; i < list.length; i++) {
			if (err) {
				list[i][1](err);
			} else {
				list[i][0]();
			}
		}
	}

	function load() {
		if (isLoaded()) {
			state = 2;
			return Promise.resolve();
		}
		var promise = new Promise(function(resolve, reject) {
			waiters.push([resolve, reject]);
		});
		if (state == 1) {
			return promise;
		}
		state = 1;
		var req = $.getScript(url, function() {
			if (typeof window == 'undefined' || window.twistyjs == undefined) {
				state = 0;
				drain(new Error('failed to load ' + url));
				return;
			}
			state = 2;
			drain();
		});
		req && req.fail && req.fail(function() {
			state = 0;
			drain(new Error('failed to load ' + url));
		});
		return promise;
	}

	return {
		load: load,
		isLoaded: isLoaded
	};
});
