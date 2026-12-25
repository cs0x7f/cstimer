"use strict";

var storage = execMain(function() {
	function num2str(val) {
		val = '' + val;
		return String.fromCharCode(47 + val.length) + val;
	}

	function getID(sessionIdx, timeIdx) {
		return 'session_' + num2str(sessionIdx) + (timeIdx == undefined ? '' : ('_' + num2str(timeIdx)));
	}
	// IndexedDB
	var indexedDB = window.indexedDB || window.webkitIndexedDB || window.mozIndexedDB || window.OIndexedDB || window.msIndexedDB;
	// var IDBTransaction = window.IDBTransaction || window.webkitIDBTransaction || window.OIDBTransaction || window.msIDBTransaction;

	var db;
	var dbRequest;
	var dbFailed;

	var keyre = /^session_\d(\d+)_\d(\d+)$/;

	function logerr(event) {
		console.log('IndexedDB Error', event || 'undefined');
	}

	function getTrans(mode, obj_callback, suc_callback, curDB, fail_callback, retried) {
		curDB = curDB || db;
		if (!curDB) { // wait for db ok
			if (dbFailed) {
				logohint.push('Database Error!!!');
				fail_callback('Cannot open database');
				return;
			}
			openDB();
			requestAnimFrame(function() {
				getTrans(mode, obj_callback, suc_callback, null, fail_callback, retried);
			});
			return;
		}
		var transaction;
		try {
			transaction = curDB.transaction(["sessions"], mode);
		} catch (e) {
			if (!retried && e.name == 'InvalidStateError') {
				db = null;
				openDB();
				setTimeout(function() {
					getTrans(mode, obj_callback, suc_callback, null, fail_callback, true);
				}, 0);
				return;
			}
			logohint.push('Database Error!!!');
			fail_callback(e);
			return;
		}
		transaction.oncomplete = suc_callback || $.noop;
		transaction.onerror = logerr;
		transaction.onabort = function(e) {
			logerr(e);
			logohint.push('Database Error!!!');
			fail_callback && fail_callback(e);
		};
		var objectStore = transaction.objectStore("sessions");
		obj_callback(objectStore);
	}

	function openDB() {
		if (dbRequest) {
			return;
		}
		try {
			dbRequest = indexedDB.open("cstimer", 1);
		} catch (e) {
			dbFailed = true;
			dbRequest = null;
			logerr(e);
			return;
		}
		dbRequest.onerror = function(event) {
			dbFailed = true;
			dbRequest = null;
			logerr(event);
		};
		//id: session_XX_XX, val: times
		dbRequest.onupgradeneeded = function() {
			var curDB = this.result || (this.transaction && this.transaction.db);
			curDB ? curDB.createObjectStore("sessions") : (this.transaction && this.transaction.abort());
		};
		dbRequest.onsuccess = function() {
			dbRequest = null;
			if (!this.result) {
				dbFailed = true;
				logerr();
				return;
			}
			DEBUG && console.log("Success opening DB");
			db = this.result;
			db.onclose = db.onversionchange = function() {
				this.close();
				if (this == db) {
					db = null;
				}
			};
		};
	}

	if (indexedDB) {
		$(openDB);
	}

	function set(sessionIdx, times, startIdx) {
		return new Promise(function(resolve, reject) {
			if (indexedDB) {
				getTrans("readwrite", function(objectStore) {
					var startTID = ~~(startIdx / 100); //update from startTID (default: 0)
					var boundKeyRange = IDBKeyRange.bound(getID(sessionIdx, startTID), getID(sessionIdx + 1), false, true);
					objectStore["delete"](boundKeyRange);
					for (var i = startTID; i < (Math.ceil(times.length / 100) || 1); i++) {
						objectStore.put(times.slice(i * 100, (i + 1) * 100), getID(sessionIdx, i));
					}
				}, function() {
					resolve(times);
				}, null, reject);
			} else {
				localStorage['session' + sessionIdx] = JSON.stringify(times);
				resolve(times);
			}
		});
	}

	function get(sessionIdx, startIdx, endIdx) {
		return new Promise(function(resolve, reject) {
			var times = [];
			if (indexedDB) {
				getTrans("readonly", function(objectStore) {
					var boundKeyRange = IDBKeyRange.bound(getID(sessionIdx), getID(sessionIdx + 1), false, true);
					objectStore.openCursor(boundKeyRange).onsuccess = function(event) {
						var cursor = event.target.result;
						if (cursor) {
							Array.prototype.push.apply(times, cursor.value);
							cursor["continue"]();
						}
					};
				}, function() {
					startIdx = startIdx || 0;
					endIdx = endIdx || times.length;
					if (startIdx != 0 || endIdx != times.length) {
						times = times.slice(startIdx, endIdx);
					}
					resolve(times);
				}, null, reject);
			} else {
				var timeStr = localStorage['session' + sessionIdx];
				if (timeStr != undefined && timeStr != '') {
					times = JSON.parse(timeStr);
				}
				if (startIdx != 0 || endIdx != times.length) {
					times = times.slice(startIdx, endIdx);
				}
				resolve(times);
			}
		});
	}

	//delete sessionIdx, and replace with sessionIdxMax
	function del(sessionIdx, sessionIdxMax, callback) {
		if (indexedDB) {
			var failed = false;
			getTrans("readwrite", function(objectStore) {
				objectStore["delete"](IDBKeyRange.bound(getID(sessionIdx), getID(sessionIdx + 1), false, true));
				var range = IDBKeyRange.bound(getID(sessionIdxMax), getID(sessionIdxMax + 1), false, true);
				objectStore.openCursor(range).onsuccess = function(event) {
					var cursor = event.target.result;
					if (cursor) {
						var m = keyre.exec(cursor.key);
						if (m) {
							objectStore.put(cursor.value, getID(sessionIdx, ~~m[2]));
							objectStore["delete"](cursor.key);
						}
						cursor["continue"]();
					}
				};
			}, callback, null, function(e) {
				failed = true;
				logerr(e);
			}, true);
			return !failed;
		} else {
			localStorage['session' + sessionIdx] = localStorage['session' + sessionIdxMax];
			delete localStorage['session' + sessionIdxMax];
			callback && requestAnimFrame(callback);
			return true;
		}
	}

	function exportAll() {
		return new Promise(function(resolve, reject) {
			var exportObj = {};
			if (indexedDB) {
				getTrans("readonly", function(objectStore) {
					objectStore.openCursor().onsuccess = function(event) {
						var cursor = event.target.result;
						if (cursor) {
							var m = keyre.exec(cursor.key);
							if (m) {
								var sessionIdx = ~~m[1];
								exportObj['session' + sessionIdx] = exportObj['session' + sessionIdx] || [];
								Array.prototype.push.apply(exportObj['session' + sessionIdx], cursor.value);
							}
							cursor["continue"]();
						}
					};
				}, function() {
					resolve(exportObj);
				}, null, reject);
			} else {
				for (var i = 1; i <= ~~kernel.getProp('sessionN'); i++) {
					if (localStorage['session' + i] != undefined) {
						exportObj['session' + i] = mathlib.str2obj(localStorage['session' + i]);
					}
				}
				resolve(exportObj);
			}
		});
	}

	//assume properties have already been imported, e.g. kernel.getProp('sessionN') is available
	function importAll(obj, curDB) {
		return new Promise(function(resolve, reject) {
			if (indexedDB) {
				getTrans("readwrite", function(objectStore) {
					objectStore.clear();
					for (var sessionIdx = 1; sessionIdx <= ~~kernel.getProp('sessionN'); sessionIdx++) {
						var times = mathlib.str2obj(obj['session' + sessionIdx] || []);
						for (var i = 0; i < (Math.ceil(times.length / 100) || 1); i++) {
							objectStore.put(times.slice(i * 100, (i + 1) * 100), getID(sessionIdx, i));
						}
					}
				}, resolve, curDB, reject);
			} else {
				for (var sessionIdx = 1; sessionIdx <= ~~kernel.getProp('sessionN'); sessionIdx++) {
					localStorage['session' + sessionIdx] = mathlib.obj2str(obj['session' + sessionIdx]);
				}
				resolve();
			}
		});
	}

	function setKey(key, value) {
		return new Promise(function(resolve, reject) {
			if (indexedDB) {
				getTrans("readwrite", function(objectStore) {
					objectStore.put(value, key);
				}, function() {
					resolve(true);
				}, null, reject);
			} else {
				localStorage[key] = value;
				resolve(true);
			}
		});
	}

	function getKey(key) {
		return new Promise(function(resolve, reject) {
			var result;
			if (indexedDB) {
				getTrans("readonly", function(objectStore) {
					objectStore.get(key).onsuccess = function(event) {
						result = event.target.result;
					};
				}, function() {
					resolve(result);
				}, null, reject);
			} else {
				resolve(localStorage[key]);
			}
		});
	}

	return {
		set: set,
		get: get,
		del: del,
		setKey: setKey,
		getKey: getKey,
		importAll: importAll,
		exportAll: exportAll
	};
});
