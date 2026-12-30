execMain(function() {

	var div;
	var puzzleDiv;
	var puzzleObj;
	var puzzle;
	var recording;
	var algorithm;
	var moveLinks = $();
	var moveOffset = 0;
	var shownStep = -1;
	var generation = 0;
	var autoOri = true;

	var rangeTime;
	var txtTime;
	var speeds = [0.2, 0.3, 0.5, 0.7, 1.0, 1.5, 2.0, 3.0, 5.0];
	var speedIdx = 4;
	var txtSpeed;
	var shareURL;
	var algSpan;
	var playSpan;
	var curScramble;
	var moveSeqTd;
	var viewControls;

	var startTs = 0;
	var activeTid = 0;
	var playMoves = []; //[[move, time], ...]
	var curPlayIdx = 0;
	var curTime = 0;
	var status = 0; // 0 - idle, 1 - play
	var maxMoveLen = 0;

	var vrcOriStr = VRCREPLAY_ORI.split('|');

	function getAlgCubingUrl(alg, setup, puzzle) {
		var dim = {
			'222': '2x2x2',
			'333': '3x3x3',
			'444': '4x4x4',
			'555': '5x5x5',
			'666': '6x6x6',
			'777': '7x7x7'
		};
		if (puzzle && !dim[puzzle] && typeof tools != 'undefined' && tools.puzzleType) {
			puzzle = tools.puzzleType(puzzle) || puzzle;
		}
		if (!puzzle || !dim[puzzle]) {
			puzzle = (typeof tools != 'undefined' && tools.getCurPuzzle && tools.getCurPuzzle()) || '333';
		}
		var url = 'https://alg.cubing.net/?alg=' + encodeURIComponent(alg || '') +
			'&setup=' + encodeURIComponent(setup || '');
		if (dim[puzzle]) {
			url += '&puzzle=' + dim[puzzle];
		}
		return url;
	}

	function setStatus(_status) {
		if (!_status) {
			clearTimeout(activeTid);
			activeTid = 0;
		}
		if (_status != status) {
			status = _status;
			playSpan.text(status ? '\ue801' : '\ue800');
			var label = status ? forkText.pause : forkText.play;
			playSpan.attr({title: label, 'aria-label': label});
		}
	}

	function startPlayMoves() {
		if (activeTid) {
			clearTimeout(activeTid);
			activeTid = 0;
		}
		startTs = +new Date - curTime;
		setStatus(1);
		updateTime();
	}

	function normTime(ts, inv) {
		if (inv) {
			return ts < 0 ? -1 : ts * speeds[speedIdx];
		} else {
			return ts < 0 ? -2000 : ts / speeds[speedIdx];
		}
	}

	function goToTime(tt) {
		for (var i = 0; i < playMoves.length; i++) {
			if (playMoves[i][1] > tt) {
				break;
			}
		}
		goToStep(i, tt);
	}

	function goToStep(step, time) {
		if (step > curPlayIdx) {
			for (var i = curPlayIdx; i < step; i++) {
				if (Math.abs(step - 1 - i) > 3) {
					puzzleObj.applyMoves([playMoves[i][0]]);
				} else {
					puzzleObj.addMoves([playMoves[i][0]]);
				}
			}
		} else if (step < curPlayIdx) {
			for (var i = curPlayIdx - 1; i >= step; i--) {
				var move = puzzleObj.moveInv(playMoves[i][0])
				if (Math.abs(step - 1 - i) > 3) {
					puzzleObj.applyMoves([move]);
				} else {
					puzzleObj.addMoves([move]);
				}
			}
		}
		curPlayIdx = step;
		curTime = normTime(time != null ? time : step ? playMoves[step - 1][1] : -1);
		updateTime();
	}

	function procClick(e) {
		var obj = $(e.target);
		if (!obj.hasClass('click') && !obj.is('[data="r"]')) {
			return;
		}
		var key = obj.attr('data');
		var _status = status;
		var ctime = normTime(curTime, true);
		setStatus(0);
		if (key == 'l') {
			if (curPlayIdx > 0) {
				goToStep(curPlayIdx - 1);
			}
		} else if (key == 'n') {
			if (curPlayIdx < playMoves.length) {
				goToStep(curPlayIdx + 1);
			}
		} else if (key == 'p') {
			if (_status == 0 && curPlayIdx == playMoves.length) {
				goToStep(0);
			}
			setStatus(1 - _status);
			if (status == 1) {
				startPlayMoves();
			}
		} else if (key == 's') {
			goToStep(0);
		} else if (key == 'e') {
			goToStep(playMoves.length);
		} else if (key == 'r') {
			goToTime(rangeTime.val());
		} else if (key == 's+') {
			speedIdx = Math.min(speedIdx + 1, speeds.length - 1);
			txtSpeed.html(speeds[speedIdx] + 'x');
			curTime = normTime(ctime);
		} else if (key == 's-') {
			speedIdx = Math.max(speedIdx - 1, 0);
			txtSpeed.html(speeds[speedIdx] + 'x');
			curTime = normTime(ctime);
		} else if (key == 'a') {
			$.clipboardCopy(shareURL).then(
				logohint.push.bind(logohint, LGHINT_LINKCOPY),
				logohint.push.bind(logohint, LGHINT_COPYFAIL)
			);
		} else if (key == 'o') {
			autoOri = !autoOri;
			if (autoOri) {
				obj.html(vrcOriStr[1]);
			} else {
				obj.html(vrcOriStr[0]);
			}
			goToStep(0);
			parseRecons(recording);
		}
	}

	function execLoop() {
		var ts = +new Date - startTs;
		if (activeTid) {
			clearTimeout(activeTid);
			activeTid = 0;
		}
		if (status == 0) {
			return curTime;
		}
		while (curPlayIdx < playMoves.length && normTime(playMoves[curPlayIdx][1]) <= ts) {
			puzzleObj.addMoves([playMoves[curPlayIdx][0]]);
			curPlayIdx++;
		}
		if (curPlayIdx >= playMoves.length) {
			return ts;
		}
		activeTid = setTimeout(execLoop, normTime(playMoves[curPlayIdx][1]) - ts);
		return ts;
	}

	function updateTime() {
		curTime = execLoop();
		var lastTs = playMoves.length > 0 ? playMoves.at(-1)[1] : 0;
		curTime = Math.min(curTime, normTime(lastTs));
		rangeTime.val(normTime(curTime, true));
		txtTime.html((curTime >= 0 ? kernel.pretty(normTime(curTime, true)) : '--') + '/' + kernel.pretty(lastTs));
		updateMoveTd();
		if (curPlayIdx == playMoves.length) {
			setStatus(0);
		}
		if (status == 1) {
			var id = generation;
			requestAnimFrame(function() {
				if (id == generation && status) {
					updateTime();
				}
			});
		}
	}

	function updateMoveTd() {
		if (shownStep == curPlayIdx) {
			return;
		}
		shownStep = curPlayIdx;
		var active = curPlayIdx - moveOffset - 1;
		if (moveLinks.length) {
			moveLinks.removeClass('selected');
			if (active >= 0) {
				moveLinks.eq(active).addClass('selected');
			}
		}
		var moves = [];
		for (var i = -4; i < 5; i++) {
			var idx = i + curPlayIdx;
			var pad;
			if (idx < 0 || idx >= playMoves.length) {
				moves[i + 4] = '<span style="color:#888;">~</span>';
				pad = mathlib.valuedArray(maxMoveLen - 1, ' ').join('');
			} else {
				var move = puzzleObj.move2str(playMoves[idx][0]);
				pad = mathlib.valuedArray(maxMoveLen - move.length, ' ').join('');
				var isRot = puzzleObj.isRotation(playMoves[idx][0]);
				if (isRot) {
					move = '<span style="color:#888;">' + move + '</span>';
				}
				moves[i + 4] = move;
			}
			if (i == 0) {
				moves[i + 4] = '<b><u>' + moves[i + 4] + '</u></b>';
			}
			moves[i + 4] = pad + moves[i + 4];
		}
		moveSeqTd.empty();
		moveSeqTd.html(moves.join('<br>'));
	}

	function fixMoveOri(move, isInit) {
		if (!autoOri || !/^\d+$/.exec(puzzle)) {
			return isInit ? [] : move;
		}
		var targetOri = kernel.getProp('giiOri');
		if (targetOri == 'auto') {
			return isInit ? [] : move;
		}
		if (isInit) {
			return puzzleObj.parseScramble(mathlib.CubieCube.rot2str[targetOri]);
		}
		targetOri = mathlib.CubieCube.rotMulI[0][~~targetOri];
		var axis = 'URFDLB'.indexOf(move[2]);
		axis = mathlib.CubieCube.rotMulM[targetOri][axis * 3] / 3;
		move = move.slice();
		move[2] = 'URFDLB'.charAt(axis);
		return move;
	}

	function parseRecons(record) {
		recording = record;
		algSpan.attr('href', getAlgCubingUrl(
			algorithm != undefined ? algorithm : record.raw.replace(/@(\d+)/g, '/*$1*/').replace(/-/g, '&#45;'),
			curScramble || '',
			puzzle
		));
		var tstamp = record.stamps.slice();
		// A slice written as M/E/S would expand to two moves for a single timestamp.
		var moves = puzzle == '333' ? record.moves.map(function(move) {
			return move.replace(/^[MES]/, face => '2-2' + {M:'L', E:'D', S:'F'}[face] + 'w');
		}) : record.moves;
		var puzzleMoves = puzzleObj.parseScramble(moves.join(' '));
		if (puzzleMoves.length != tstamp.length) {
			return showError();
		}
		rangeTime.attr('min', -1);
		rangeTime.attr('max', tstamp.at(-1));
		playMoves = fixMoveOri(null, true);
		moveOffset = playMoves.length;
		for (var i = 0; i < playMoves.length; i++) {
			playMoves[i] = [playMoves[i], -1];
		}
		for (var i = 0; i < puzzleMoves.length; i++) {
			if (tstamp[i] == 0 && (!i || tstamp[i - 1] < 0) && puzzleObj.isRotation(puzzleMoves[i])) {
				tstamp[i] -= 1;
			}
			playMoves.push([fixMoveOri(puzzleMoves[i]), tstamp[i]]);
		}
		maxMoveLen = 1;
		for (var i = 0; i < playMoves.length; i++) {
			maxMoveLen = Math.max(maxMoveLen, ("" + puzzleObj.move2str(playMoves[i][0])).length);
		}
		curPlayIdx = 0;
		shownStep = -1;
		curTime = normTime(-1);
		startPlayMoves();
		return true;
	}

	function showError() {
		div.hide();
		div.before($('<p>').text(forkText.replayUnavailable));
	}

	function withPlaybackTiming(record) {
		if (record.stamps) {
			return record;
		}
		var raw = record.raw || '';
		var moves = [];
		var stamps = [];
		var ts = 0;
		for (var token of raw.replace(/\/\/[^\n]*/g, ' ').split(/\s+/)) {
			if (!token) {
				continue;
			}
			var timed = /^(.*)@(\d+)$/.exec(token);
			ts = timed ? ~~timed[2] : ts + 1000;
			moves.push(timed ? timed[1] : token);
			stamps.push(ts);
		}
		return {puzzle: record.puzzle, raw: raw, moves: moves, stamps: stamps};
	}

	function stop() {
		generation++;
		setStatus(0);
	}

	function openReplay(container, scramble, record, alg, details) {
		initDom(container);
		var id = generation;
		viewControls.hide();
		moveLinks = details ? details.find('.reconsMoves span') : $();
		algorithm = alg;
		record = withPlaybackTiming(record);
		if (!record.moves.length || details && (typeof scramble != 'string' || !scramble.trim())) {
			return showError();
		}
		puzzle = record.puzzle;
		var size = ['222', '333', '444', '555', '666', '777', '888', '999', '101010', '111111'].indexOf(puzzle);
		curScramble = scramble || '';
		shareURL = new URL('?vrcreplay=' + LZString.compressToEncodedURIComponent(JSON.stringify([scramble, record.raw, puzzle])), location).toString();
		var options = {};
		if (size != -1) {
			options['puzzle'] = 'cube' + (size + 2);
			options.allowViewRotation = true;
		} else if (/^udpoly$/.exec(puzzle)) {
			options.puzzle = puzzle;
			options.scramble = scramble;
		} else if (puzzleFactory.twistyre.exec(puzzle)) {
			options.puzzle = puzzle;
		} else {
			return showError();
		}
		puzzleFactory.init(options, $.noop, puzzleDiv, function(ret) {
			if (id != generation) {
				return;
			}
			puzzleObj = ret;
			if (!puzzleObj) {
				return showError();
			}
			div.show();
			viewControls.toggle(size != -1);
			puzzleObj.resize();
			puzzleObj.applyMoves(puzzleObj.parseScramble(curScramble));
			if (!parseRecons(record)) {
				return;
			}
			if (details) {
				details.find('[data-step]').addClass('click').click(function() {
					setStatus(0);
					goToStep(moveOffset + Number($(this).attr('data-step')));
				});
			}
		});
	}

	function initDom(container) {
		if (div) {
			return;
		}
		div = container.empty().click(procClick);
		puzzleDiv = $('<td style="height:80%">');
		function control(key, icon, label) {
			return $('<span class="click playbutton">').attr({data: key, title: label, 'aria-label': label}).text(icon);
		}
		function viewButton(horizontal, vertical, text, label) {
			return $('<input type="button">').val(text).attr({title: label, 'aria-label': label})
				.click(function() { puzzleObj.rotateView(horizontal, vertical); });
		}
		viewControls = $('<tr>').append($('<td colspan="2">').append(
			$('<div class="replayViewControls" role="group">').attr('aria-label', forkText.rotateCube).append(
				$('<span>').text(forkText.rotateCube),
				viewButton(-1, 0, '←', forkText.rotateLeft),
				viewButton(1, 0, '→', forkText.rotateRight),
				viewButton(0, -1, '↑', forkText.rotateUp),
				viewButton(0, 1, '↓', forkText.rotateDown),
				viewButton(0, 0, forkText.resetView, forkText.resetView)
			)
		)).hide();
		rangeTime = $('<input type="range" style="width:50%;" data="r">')
			.attr('aria-label', forkText.replayTimeline).on('input', procClick);
		txtTime = $('<span style="user-select:none;"></span>');
		txtSpeed = $('<span style="user-select:none;">1x</span>');
		algSpan = $('<a target="_blank">\u23efAlg</a>');
		playSpan = control('p', '\ue800', forkText.play);
		moveSeqTd = $('<td style="width:0%;font-family:monospace;white-space:pre;">');
		div.append(
			$('<tr>').append($('<td>').append(
				control('o', vrcOriStr[1]), ' | ',
				algSpan, ' |',
				control('a', VRCREPLAY_SHARE)
			)),
			$('<tr>').append(puzzleDiv, moveSeqTd),
			viewControls,
			$('<tr>').append($('<td style="display:flex;justify-content:center;">').append(txtSpeed, ' ', rangeTime, ' ', txtTime)),
			$('<tr>').append($('<td>').append(
				control('s-', '\ue807', forkText.slower),
				control('s+', '\ue806', forkText.faster),
				control('s', '\ue802', forkText.firstMove),
				control('l', '\ue804', forkText.previousMove),
				playSpan,
				control('n', '\ue805', forkText.nextMove),
				control('e', '\ue803', forkText.lastMove)
			))
		);
	}

	puzzleFactory.replay = {
		open: openReplay,
		stop: stop
	};
});
