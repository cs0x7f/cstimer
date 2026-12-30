var puzzleFactory = execMain(function() {
	var isLoading = 0;

	var twistyScene;
	var twisty;
	var qcubeObj;

	function Puzzle(twistyScene, twisty) {
		this.twistyScene = twistyScene;
		this.twisty = twisty;
	}

	Puzzle.prototype.keydown = function(args) {
		return this.twistyScene.keydown(args);
	};

	Puzzle.prototype.resize = function() {
		return this.twistyScene.resize();
	};

	Puzzle.prototype.rotateView = function(horizontal, vertical) {
		this.twistyScene.rotateView(horizontal, vertical);
	};

	Puzzle.prototype.addMoves = function(args) {
		return this.twistyScene.addMoves(args);
	};

	Puzzle.prototype.applyMoves = function(args) {
		return this.twistyScene.applyMoves(args);
	};

	Puzzle.prototype.addMoveListener = function(listener) {
		return this.twistyScene.addMoveListener(listener);
	};

	Puzzle.prototype.getDomElement = function() {
		return this.twistyScene.getDomElement();
	};

	Puzzle.prototype.isRotation = function(move) {
		return this.twisty.isInspectionLegalMove(this.twisty, move);
	};

	Puzzle.prototype.move2str = function(move) {
		return this.twisty.move2str(move);
	};

	Puzzle.prototype.moveInv = function(move) {
		return this.twisty.moveInv(move);
	};

	Puzzle.prototype.toggleColorVisible = function(args) {
		return this.twisty.toggleColorVisible(this.twisty, args);
	};

	Puzzle.prototype.isSolved = function(args) {
		return this.twisty.isSolved(this.twisty, args);
	};

	Puzzle.prototype.moveCnt = function(clr) {
		return this.twisty.moveCnt(clr);
	};

	Puzzle.prototype.parseScramble = function(scramble, addPreScr) {
		return this.twisty.parseScramble(scramble, addPreScr);
	};

	var toInitCalls = [];

	var prevParents = [];

	function init(options, moveListener, parent, callback) {
		if (!extLoader.isLoaded()) {
			if (!isLoading && document.createElement('canvas').getContext) {
				isLoading = 1;
				toInitCalls.push(init.bind(null, options, moveListener, parent, callback));
				var onLoadEnd = function() {
					isLoading = 2;
					var calls = toInitCalls;
					toInitCalls = [];
					for (var i = 0; i < calls.length; i++) {
						calls[i]();
					}
				};
				extLoader.load().then(onLoadEnd, function() {
					onLoadEnd();
					isLoading = 0;
				});
			} else if (isLoading == 1) {
				toInitCalls.push(init.bind(null, options, moveListener, parent, callback));
			} else {
				callback(undefined, true);
			}
			return;
		}
		var style = /^q[2l]?$/.exec(options['style']) ? 'q' : 'v';
		var child = null;
		for (var i = 0; i < prevParents.length; i++) {
			if (prevParents[i][0] == parent) {
				child = prevParents[i];
				break;
			}
		}
		var isInit = !child || child[1] != style;
		if (isInit) {
			if (!child) {
				child = [parent, style];
				prevParents.push(child);
			} else {
				child[1] = style;
			}
			if (style == 'q') {
				twistyScene = new twistyjs.qcube.TwistyScene();
			} else {
				twistyScene = new twistyjs.TwistyScene();
			}
			child[2] = new Puzzle(twistyScene, null);
			parent.empty().append(child[2].getDomElement());
			child[2].addMoveListener(moveListener);
		}
		var puzzle = options['puzzle'];
		options["type"] = puzzle;
		if (puzzle.startsWith("cube")) {
			options["type"] = "cube";
			options["faceColors"] = $.col2std(kernel.getProp("colcube"), [3, 4, 5, 0, 1, 2]); // U L F D L B
			options["dimension"] = ~~puzzle.slice(4) || 3;
			options["stickerWidth"] = 1.7;
		} else if (puzzle == "skb") {
			options["type"] = "skewb";
			options["faceColors"] = $.col2std(kernel.getProp("colskb"), [0, 5, 4, 2, 1, 3]);
		} else if (puzzle == "mgm" || puzzle == "prc" || puzzle == "klm" || puzzle == "giga") {
			options["faceColors"] = $.col2std(kernel.getProp("colmgm"), [0, 2, 1, 5, 4, 3, 11, 9, 8, 7, 6, 10]);
		} else if (puzzle == "pyr" || puzzle == "mpyr") {
			options["faceColors"] = $.col2std(kernel.getProp("colpyr"), [3, 1, 2, 0]);
		} else if (puzzle == "sq1") {
			options["faceColors"] = $.col2std(kernel.getProp("colsq1"), [0, 5, 4, 2, 1, 3]);
		} else if (puzzle == "clk") {
			options["faceColors"] = $.col2std(kernel.getProp("colclk"), [1, 2, 0, 3, 4]);
		} else if (puzzle == "fto" || puzzle == "dmd") {
			options["faceColors"] = $.col2std(kernel.getProp("colfto"), [0, 3, 1, 2, 6, 7, 5, 4]);
		} else if (/^heli(?:2x2|cv)?|crz3a|redi|dino$/.exec(puzzle)) {
			options["faceColors"] = $.col2std(kernel.getProp("colcube"), [3, 4, 5, 0, 1, 2]);
		} else if (/^ctico$/.exec(puzzle)) {
			options["faceColors"] = $.col2std(kernel.getProp("colico"), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
		}
		options['scale'] = 0.9;
		child[2].twistyScene.initializeTwisty(options);
		child[2].twisty = child[2].twistyScene.getTwisty();
		child[2].resize();
		callback(child[2], isInit);
	}

	var replayTable = $('<table class="replayPlayer">');
	var replayViewer = $('<div>');
	var replaySession = 0;

	function popupReplay(scramble, raw, puzzle, algorithm) {
		puzzle = puzzle || tools.getCurPuzzle() || '333';
		showReplay(scramble, {raw: raw, puzzle: tools.puzzleType(puzzle) || puzzle}, algorithm);
	}

	function popupRecording(scramble, record, details) {
		showReplay(scramble, record, undefined, details);
	}

	function showReplay(scramble, record, algorithm, details) {
		var session = ++replaySession;
		var ready = false;
		var playable = !details || record && record.stamps;

		function tryOpen() {
			if (replaySession == session && ready && puzzleFactory.replay) {
				puzzleFactory.replay.open(replayTable, scramble, record, algorithm, details);
			}
		}

		function cancel(hide) {
			if (replaySession != session) {
				return;
			}
			replaySession++;
			puzzleFactory.replay && puzzleFactory.replay.stop();
			hide && kernel.hideDialog();
		}

		if (puzzleFactory.replay) {
			puzzleFactory.replay.stop();
		}
		replayTable.detach().hide();
		replayViewer.empty().toggleClass('reconsViewer', !!details).append(replayTable, details);
		if (playable && !puzzleFactory.replay) {
			extLoader.load().then(tryOpen, cancel.bind(null, true));
		}
		kernel.showDialog([replayViewer, cancel, undefined, cancel], details ? 'recons' : 'share',
			details ? TOOLS_RECONS : VRCREPLAY_TITLE, function() {
			ready = true;
			if (playable) {
				tryOpen();
			}
		});
	}

	$(function() {
		var req = $.urlParam('vrcreplay');
		if (req) {
			$.clearUrl('vrcreplay');
			try {
				req = JSON.parse(LZString.decompressFromEncodedURIComponent(decodeURIComponent(req)));
				setTimeout(function() {
					popupReplay(req[0], req[1], req[2]);
				}, 500);
			} catch (e) {
				console.log(e);
			}
		}
	});

	return {
		twistyre: new RegExp("^(" + $.TWISTY_RE + ")$"),
		init: init,
		popupReplay: popupReplay,
		popupRecording: popupRecording
	}
});
