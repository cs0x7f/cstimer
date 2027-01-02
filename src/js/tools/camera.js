"use strict";

var cameraTool = execMain(function() {
	var cameraBase = 'camera_worker/';
	var cameraOpts = {
		'model': 'A',
		'locator': 'auto',
		'roi': null
	};
	var maxInFlight = 3;
	var stream = null;
	var active = false;
	var state = 'off';
	var opening = false;
	var startingWorker = false;
	var inFlight = 0;
	var frameCallback = null;
	var previewRatio = 1;
	var previewRes = null;
	var faceChars = 'URFDLB';
	var swatches = ['#ffffff', '#ff2444', '#14ed80', '#ffec25', '#ff8200', '#2788ff'];
	var stateWidth = 30;
	var stateTrans = [
		[1, -0.5, 1.5, 0, 0.5, 0],
		[0.5, 0, 3, -0.5, 1, 1.5],
		[1, 0, 0, 0, 1, 1.5],
		[1, 0.5, 5.5, 0, 0.5, 0],
		[-0.5, 0, 7, -0.5, -1, 4.5],
		[-1, 0, 10, 0, -1, 4.5]
	];

	var metrics = (function() {
		var ema = null;
		var lastTrigger = 0;
		var el = $('<td />').text('0 fps');

		function trigger(rst) {
			if (rst) {
				ema = null;
				lastTrigger = 0;
				el.text('0 fps');
				return;
			}
			var now = performance.now();
			if (!lastTrigger) {
				lastTrigger = now;
				return;
			}
			var gap = now - lastTrigger;
			ema = ema == null ? gap : ema * 0.95 + gap * 0.05;
			lastTrigger = now;
			el.text(Math.round(1000 / ema) + ' fps');
		}

		return {
			el: el,
			trigger: trigger
		};
	})();

	var workerLink = (function() {
		var worker = null;
		var pending = {};
		var serial = 0;

		function open(url, onGrid, onError) {
			var w = new Worker(url);
			worker = w;
			w.onmessage = function(e) {
				var data = e['data'];
				var type = data['type'];
				if (type === 'points') {
					if (data['grid'] && onGrid) {
						onGrid(data['grid']);
					}
					return;
				}
				var cb = pending[data['id']];
				if (!cb) {
					return;
				}
				delete pending[data['id']];
				if (type === 'done') {
					cb.resolve(data['value']);
				} else if (type === 'error') {
					cb.reject(Error(data['message'] || 'Worker error'));
				}
			};
			w.onerror = onError;
		}

		function ask(type, fields, transfer) {
			return new Promise(function(resolve, reject) {
				var id = ++serial;
				pending[id] = {
					resolve: resolve,
					reject: reject
				};
				var msg = fields || {};
				msg['type'] = type;
				msg['id'] = id;
				worker.postMessage(msg, transfer || []);
			});
		}

		function close() {
			if (worker) {
				worker.onmessage = worker.onerror = null;
				worker.terminate();
				worker = null;
			}
			pending = {};
		}

		function ready() {
			return !!worker;
		}

		return {
			open: open,
			ask: ask,
			close: close,
			ready: ready
		};
	})();

	var captureFlow = (function() {
		var capture = null;
		var endTimer = 0;

		function clearTimeoutEnd() {
			if (endTimer) {
				clearTimeout(endTimer);
				endTimer = 0;
			}
		}

		function clearCaptures() {
			clearTimeoutEnd();
			capture = null;
		}

		function cancelPending() {
			if (!capture) {
				return;
			}
			clearCaptures();
			if (workerLink.ready()) {
				workerLink.ask('cancel', {}).catch($.noop);
			}
		}

		function makeCapture() {
			if (!tools.isPuzzle('333')) {
				return null;
			}
			var ctx = {
				startMs: null
			};
			Promise.resolve().then(function() {
				ctx.startMs = timer.getStartTime();
			});
			return ctx;
		}

		function startCapture(ctx) {
			capture = ctx;
			clearPreview();
			setStatus('Starting...', 'track');
			workerLink.ask('begin', {
				'opts': cameraOpts,
				'hz': 30
			}).then(function() {
				setStatus('Recording...');
			}, function(e) {
				fail('Start error: ' + e.message);
			});
		}

		function pushRecons(ctx, result) {
			var seq = [];
			for (var i = 0; i < result['events'].length; i++) {
				var event = result['events'][i];
				seq.push([event['move'], Math.max(0, Math.round(event['sec'] * 1000 - ctx.startMs))]);
			}
			kernel.pushSignal('camrecons', [ctx.scramble, [cubeutil.moveSeq2str(seq), '333']]);
		}

		function finishCapture() {
			var ctx = capture;
			if (!ctx) {
				return;
			}
			capture = null;
			endTimer = 0;
			setStatus('...', 'ready');
			workerLink.ask('end', {
				'initial': ctx.initial,
				'mark': null
			}).then(function(result) {
				if (result && result['ok']) {
					if (result['events'] && result['events'].length) {
						pushRecons(ctx, result);
						setStatus('Success');
					} else {
						setStatus('Empty');
					}
				} else {
					setStatus(result && result['reason'] ? reasonText(result['reason']) : 'Failed');
				}
			}, function(e) {
				setStatus('Error: ' + e.message, 'ready');
			});
		}

		function onTimerStart() {
			if (state === 'track' || !active || !stream || !workerLink.ready()) {
				return;
			}
			var ctx = makeCapture();
			if (ctx) {
				startCapture(ctx);
			}
		}

		function onTime(record) {
			if (!capture) {
				return;
			}
			var scramble = String(record && record[1] || '');
			capture.scramble = scramble;
			capture.initial = min2phase.fromScramble(scramble.replace(/\s+/g, ' ').trim());
			clearTimeoutEnd();
			endTimer = setTimeout(finishCapture, 300);
		}

		function onTimerSignal(signal, value) {
			if (signal === 'timerStatus') {
				if (value > 0) {
					onTimerStart();
				} else if (value < 0 && capture && !capture.initial) {
					clearTimeoutEnd();
					endTimer = setTimeout(function() {
						if (capture && !capture.initial) {
							cancelPending();
							if (state === 'track') {
								setStatus('Camera ready', 'ready');
							}
						}
					}, 300);
				}
			} else if (signal === 'timestd') {
				onTime(value);
			}
		}

		return {
			onTimerSignal: onTimerSignal,
			cancelPending: cancelPending,
			clear: clearCaptures
		};
	})();
	var stateCanvas = $('<canvas />').css({
		'display': 'block',
		'box-sizing': 'content-box',
		'margin': 'auto',
		'padding': '5px'
	});
	var stateRow = $('<tr />').append($('<td colspan=2 style="padding:0;">').append(stateCanvas)).hide();
	var settingsEl = $('<span class="click" />').text(TOOLS_CAMERA_RECONSTRUCTION);
	var hintEl = $('<span />').text(TOOLS_CAMERA_HINT);
	var statusEl = $('<td />');
	var infoEl = $('<td />');
	var backendEl = $('<td />');
	var root = $('<div />').append(
		$('<table class="table" />').css('font-size', '75%').append(
			$('<tr />').append($('<td colspan=2 />').append(settingsEl)),
			$('<tr />').append(statusEl, infoEl),
			$('<tr />').append(backendEl, metrics.el),
			stateRow
		)
	);
	var video = $('<video />').attr({
		'autoplay': '',
		'playsinline': '',
		'muted': ''
	}).prop('muted', true).css({
		'position': 'absolute',
		'left': '0',
		'top': '0',
		'width': '100%',
		'height': '100%',
		'opacity': '0',
		'pointer-events': 'none'
	});
	var overlay = $('<canvas />').css({
		'width': 'min(100cqw, calc(100cqh * var(--preview-ratio, 1)), 480px)',
		'aspect-ratio': 'var(--preview-ratio, 1)',
		'background': '#000',
		'pointer-events': 'none'
	});
	var previewShell = $('<div />').css({
		'position': 'absolute',
		'left': '0',
		'top': '0',
		'width': '100%',
		'height': '100%',
		'display': 'flex',
		'align-items': 'center',
		'justify-content': 'center',
		'overflow': 'hidden',
		'container-type': 'size'
	}).append(video, overlay);
	var deviceSel = $('<select />');
	var locatorSel = $('<select />').append(
		$('<option value="auto" />').text('Auto'),
		$('<option value="focus" />').text('Focus')
	).val(cameraOpts['locator']);
	var openBtn = null;
	var dialogRoot = $('<div />').append(
		$('<table class="table" />').css({
			'width': '100%',
			'height': '100%',
			'table-layout': 'fixed'
		}).append(
			$('<tr style="height:100%;" />').append(
				$('<td colspan=4 />').css({'padding': 0, 'position': 'relative'}).append(previewShell)
			),
			$('<tr />').append(
				$('<td />').text('Camera'),
				$('<td />').css('padding', 0).append(deviceSel.css({'width': '100%', 'max-width': '100%'})),
				$('<td />').text('Locator'),
				$('<td />').css('padding', 0).append(locatorSel.css({'width': '100%', 'max-width': '100%'}))
			),
			$('<tr />').append($('<td colspan=4 />').append(hintEl))
		)
	);

	function setStatus(text, nextState) {
		if (text !== undefined && text !== null) {
			infoEl.text(text);
		}
		if (nextState !== undefined) {
			state = nextState;
			statusEl.text(nextState);
		}
	}

	function reasonText(reason) {
		var texts = {
			'r_nov': 'Undetected',
			'r_nof': 'Unsolvable',
			'r_stop': 'Unsolved',
			'r_bldv': 'Unproven',
			'r_bldt': 'Untracked',
			'r_man': 'Manual'
		};
		return texts[reason] || reason;
	}

	function updateDevices() {
		var media = navigator['mediaDevices'];
		if (!media || !media['enumerateDevices']) {
			return;
		}
		var selected = deviceSel.val() || '';
		media['enumerateDevices']().then(function(devices) {
			deviceSel.empty().append($('<option value="" />').text('Default camera'));
			var count = 0;
			for (var i = 0; i < devices.length; i++) {
				var device = devices[i];
				if (device['kind'] === 'videoinput' && device['deviceId']) {
					count++;
					deviceSel.append($('<option />').val(device['deviceId']).text(device['label'] || ('Camera ' + count)));
				}
			}
			deviceSel.val(selected);
			if (deviceSel.val() === null) {
				deviceSel.prop('selectedIndex', 0);
			}
		}).catch($.noop);
	}

	function openSettings() {
		updateDevices();
		locatorSel.rechg(function() {
			cameraOpts['locator'] = locatorSel.val();
		});
		deviceSel.rechg(function() {
			if (stream) {
				stopFrames();
				stopStream();
				openCamera();
			}
		});
		kernel.showDialog([dialogRoot, undefined, undefined, $.noop,
			['Open camera', function() {
				toggleCamera();
				return false;
			}],
			[OK_LANG, function() {
				return true;
			}]
		], 'share', TOOLS_CAMERA_RECONSTRUCTION);
		openBtn = dialogRoot.closest('.dialog').find('.button input.buttonOK').first();
		updateControls();
		if (stream) {
			playVideo();
		}
	}

	function updateControls() {
		var disabled = opening || state === 'track';
		if (openBtn) {
			openBtn.val(stream ? 'Close camera' : 'Open camera').prop('disabled', opening);
		}
		deviceSel.prop('disabled', disabled);
		locatorSel.prop('disabled', disabled);
	}

	function toggleCamera() {
		if (stream) {
			closeCamera();
		} else {
			openCamera();
		}
	}

	function clearPreview() {
		previewRes = null;
		var canvas = overlay[0];
		var ctx = canvas.getContext('2d');
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, canvas.width, canvas.height);
	}

	function drawOverlay(ctx, rect, res) {
		var roi = res['roi'];
		var a = roi['size'] * Math.min(rect.width, rect.height);
		var x = rect.width * roi['x'] - a / 2;
		var y = rect.height * roi['y'] - a / 2;
		ctx.strokeStyle = '#79f7cc';
		ctx.lineWidth = 1.5;
		ctx.setLineDash([6, 4]);
		ctx.strokeRect(x, y, a, a);
		ctx.setLineDash([]);
		var points = res['points'];
		for (var i = 0; i < points.length; i++) {
			var point = points[i];
			ctx.fillStyle = swatches[point[2]] || '#fff';
			ctx.strokeStyle = '#091327';
			ctx.lineWidth = 1.4;
			ctx.beginPath();
			ctx.arc(x + a * point[0], y + a * point[1], Math.max(3, a / 50), 0, 2 * Math.PI);
			ctx.fill();
			ctx.stroke();
		}
	}

	function drawFrame(image) {
		var vw = image.displayWidth || image.width;
		var vh = image.displayHeight || image.height;
		if (!vw || !vh) {
			return;
		}
		var canvas = overlay[0];
		var aspect = vw / vh;
		if (aspect !== previewRatio) {
			previewRatio = aspect;
			canvas.style.setProperty('--preview-ratio', aspect);
		}
		var rect = canvas.getBoundingClientRect();
		if (!rect.width || !rect.height) {
			return;
		}
		var dpr = window.devicePixelRatio || 1;
		var cw = Math.round(rect.width * dpr);
		var ch = Math.round(rect.height * dpr);
		if (canvas.width !== cw || canvas.height !== ch) {
			canvas.width = cw;
			canvas.height = ch;
		}
		var ctx = canvas.getContext('2d');
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, rect.width, rect.height);
		ctx.drawImage(image, 0, 0, rect.width, rect.height);
		if (previewRes && previewRes['roi'] && previewRes['points']) {
			drawOverlay(ctx, rect, previewRes);
		}
	}

	function showState(grid) {
		var chars = '';
		for (var i = 0; i < 54; i++) {
			if (!grid) {
				chars += '?';
				continue;
			}
			var best = 0;
			var max = -Infinity;
			for (var c = 0; c < 6; c++) {
				var v = grid[i * 6 + c];
				if (v > max) {
					max = v;
					best = c;
				}
			}
			chars += max > 0 ? faceChars.charAt(best) : '?';
		}
		var colors = kernel.getProp('colcube').match(/#[0-9a-fA-F]{3}/g);
		var ctx = stateCanvas[0].getContext('2d');
		var imgSize = kernel.getProp('imgSize') / 60;
		stateCanvas.width((10 / 4.5 * 21 * imgSize) + 'em');
		stateCanvas.height((21 * imgSize) + 'em');
		stateCanvas.attr('width', 10 * stateWidth);
		stateCanvas.attr('height', 4.5 * stateWidth);
		for (var f = 0; f < 6; f++) {
			var trans = stateTrans[f].slice();
			for (var j = 0; j < trans.length; j++) {
				trans[j] *= stateWidth;
			}
			for (var x = 0; x < 3; x++) {
				for (var y = 0; y < 3; y++) {
					$.ctxDrawPolygon(ctx, colors['DLBURF'.indexOf(chars.charAt((f * 3 + y) * 3 + x))] || '#888', [
						[x, x, x + 1, x + 1],
						[y, y + 1, y + 1, y]
					], trans);
				}
			}
		}
		stateRow.show();
	}

	function playVideo() {
		video[0].play().catch($.noop);
	}

	function stopMedia(s) {
		var tracks = s.getTracks();
		for (var i = 0; i < tracks.length; i++) {
			tracks[i].stop();
		}
	}

	function stopStream() {
		if (stream) {
			stopMedia(stream);
			stream = null;
		}
		video[0].srcObject = null;
		clearPreview();
	}

	function stopFrames() {
		if (frameCallback != null) {
			video[0].cancelVideoFrameCallback(frameCallback);
			frameCallback = null;
		}
	}

	function takeFrame() {
		try {
			return new VideoFrame(video[0]);
		} catch (e) {
			return null;
		}
	}

	function sendFrame(type) {
		var dialogOpen = !!dialogRoot.closest('.dialog').length;
		var canSend = inFlight < maxInFlight && workerLink.ready();
		if (!dialogOpen && !canSend) {
			return;
		}
		var image = takeFrame();
		if (!image) {
			return;
		}
		if (dialogOpen) {
			drawFrame(image);
		}
		if (!canSend) {
			image.close();
			return;
		}
		var started = performance.now();
		var current = stream;
		inFlight++;
		workerLink.ask(type, {
			'image': image,
			'opts': cameraOpts,
			'stamp': started / 1000
		}, [image]).then(function(res) {
			inFlight--;
			if (stream) {
				metrics.trigger();
			}
			if (stream !== current || state === 'track') {
				return;
			}
			if (res && res['grid']) {
				showState(res['grid']);
			}
			if (type === 'preview') {
				previewRes = res;
			}
		}, function(e) {
			inFlight--;
			captureFlow.cancelPending();
			setStatus('Error: ' + e.message, 'ready');
		});
	}

	function scheduleCamera() {
		if (!active || !stream) {
			return;
		}
		var v = video[0];
		if (!v.requestVideoFrameCallback) {
			fail('Camera capture unavailable');
			return;
		}
		frameCallback = v.requestVideoFrameCallback(function() {
			frameCallback = null;
			if (!active || !stream) {
				return;
			}
			if (state === 'track') {
				sendFrame('frame');
			} else {
				sendFrame('preview');
			}
			scheduleCamera();
		});
	}

	function openCamera() {
		if (stream || opening) {
			return;
		}
		var media = navigator['mediaDevices'];
		if (!media || !media['getUserMedia']) {
			fail('Camera unavailable');
			return;
		}
		if (!workerLink.ready()) {
			startWorker();
		}
		opening = true;
		setStatus('Opening camera...', 'open');
		updateControls();
		var deviceId = deviceSel.val();
		media['getUserMedia']({
			'video': deviceId ? {
				'deviceId': {
					'exact': deviceId
				}
			} : true,
			'audio': false
		}).then(function(s) {
			opening = false;
			if (!active) {
				stopMedia(s);
				return;
			}
			stream = s;
			metrics.trigger(true);
			video[0].srcObject = s;
			playVideo();
			setStatus('Camera ready', 'ready');
			updateControls();
			updateDevices();
			scheduleCamera();
		}, function(e) {
			fail('Camera error: ' + e.message);
		});
	}

	function closeCamera() {
		if (!stream) {
			return;
		}
		metrics.trigger(true);
		stopFrames();
		captureFlow.cancelPending();
		stopStream();
		setStatus('Camera off', 'off');
		updateControls();
	}

	function startWorker() {
		if (startingWorker || workerLink.ready()) {
			return;
		}
		startingWorker = true;
		Promise.resolve().then(function() {
			if (!active) {
				return;
			}
			workerLink.open(cameraBase + 'worker.js', showState, function() {
				fail('Worker error');
			});
			return workerLink.ask('init', {
				'preference': 'auto',
				'model': 'A'
			});
		}).then(function(meta) {
			startingWorker = false;
			if (!meta) {
				return;
			}
			backendEl.text(meta['provider'] === 'webgpu' ? 'GPU' : 'CPU');
			if (!stream && !opening) {
				setStatus('Camera off');
			}
		}).catch(function(e) {
			startingWorker = false;
			if (active) {
				fail('Worker error: ' + e.message);
			}
		});
	}

	function fail(message, nextState) {
		stopFrames();
		captureFlow.clear();
		workerLink.close();
		stopStream();
		metrics.trigger(true);
		inFlight = 0;
		opening = false;
		startingWorker = false;
		backendEl.text('');
		updateControls();
		setStatus(message || 'Error', nextState || 'error');
	}

	function cleanup() {
		if (dialogRoot.closest('.dialog').length) {
			kernel.hideDialog();
		}
		root.detach();
	}

	function execFunc(fdiv) {
		if (!fdiv) {
			cleanup();
			return;
		}
		var initialized = active;
		if (!initialized) {
			active = true;
			inFlight = 0;
			setStatus('Camera off', 'off');
			updateControls();
		}
		if (root.parent()[0] !== fdiv) {
			fdiv.empty().append(root);
		}
		settingsEl.reclk(openSettings);
		if (!initialized) {
			showState();
			startWorker();
		}
	}

	$(function() {
		tools.regTool('camera', TOOLS_HARDWARE + '>' + TOOLS_CAMERA_RECONSTRUCTION, execFunc);
		kernel.regListener('camera', 'timerStatus', captureFlow.onTimerSignal);
		kernel.regListener('camera', 'timestd', captureFlow.onTimerSignal);
	});
});
