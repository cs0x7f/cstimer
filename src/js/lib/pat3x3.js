var pat3x3 = (function() {

	var bitCount = mathlib.bitCount;

	function iterFill(depth, mask, ori, parity, memo, candidates, nOri, sampleArr) {
		var key = (mask * nOri + ori) * 2 + parity;
		if (!sampleArr && key in memo) {
			return memo[key];
		}
		if (depth == candidates.length) {
			if (ori == 0 && parity == 0) {
				memo[key] = 1;
			} else {
				memo[key] = 0;
			}
			return memo[key];
		}
		var cnt = 0;
		var probs = [];
		for (var i = 0; i < candidates[depth].length; i++) {
			probs[i] = 0;
			var piece = candidates[depth][i][0];
			if (mask >> piece & 1) {
				continue;
			}
			probs[i] = iterFill(depth + 1,
				mask | 1 << piece,
				(ori + candidates[depth][i][1]) % nOri,
				parity ^ (bitCount(mask >> piece) & 1),
				memo, candidates, nOri
			);
			cnt += probs[i];
		}
		if (sampleArr) {
			var action = candidates[depth][mathlib.rndProb(probs)];
			sampleArr[depth] = action;
			return iterFill(depth + 1,
				mask | 1 << action[0],
				(ori + action[1]) % nOri,
				parity ^ (bitCount(mask >> action[0]) & 1),
				memo, candidates, nOri, sampleArr
			);
		}
		memo[key] = cnt;
		return memo[key];
	}

	function genCandidates(facelet, solved, pieces) {
		var nPiece = pieces.length;
		var nOri = pieces[0].length;
		var candidates = [];
		for (var pos = 0; pos < nPiece; pos++) {
			candidates[pos] = [];
			for (var piece = 0; piece < nPiece; piece++) {
				for (var ori = 0; ori < nOri; ori++) {
					var isValid = true;
					for (var chk = 0; chk < nOri; chk++) {
						var target = facelet[pieces[pos][chk]]
						if (target != -1 && target != solved[pieces[piece][(nOri - ori + chk) % nOri]]) {
							isValid = false;
							break;
						}
					}
					if (isValid) {
						candidates[pos].push([piece, ori]);
					}
				}
			}
		}
		return candidates;
	}

	function calcPattern(facelet, solved) {
		facelet = facelet.split("");
		solved = (solved || mathlib.SOLVED_FACELET).split("");
		for (var i = 0; i < facelet.length; i++) {
			facelet[i] = "URFDLB-XYZ".indexOf(facelet[i]);
			solved[i] = "URFDLB-XYZ".indexOf(solved[i]);
		}
		var cornCandidates = genCandidates(facelet, solved, mathlib.CubieCube.cFacelet);
		var edgeCandidates = genCandidates(facelet, solved, mathlib.CubieCube.eFacelet);
		var cornCnts = [];
		var edgeCnts = [];
		var cornMemo = {};
		var edgeMemo = {};
		for (var parity = 0; parity < 2; parity++) {
			cornCnts[parity] = iterFill(0, 0, 0, parity, cornMemo, cornCandidates, 3);
			edgeCnts[parity] = iterFill(0, 0, 0, parity, edgeMemo, edgeCandidates, 2);
		}
		return [cornCnts, edgeCnts, cornMemo, edgeMemo, cornCandidates, edgeCandidates];
	}

	function genPattern(cornCnts, edgeCnts, cornMemo, edgeMemo, cornCandidates, edgeCandidates) {
		var parity = ~~mathlib.rndHit(cornCnts[1] * edgeCnts[1] / (cornCnts[0] * edgeCnts[0] + cornCnts[1] * edgeCnts[1]));
		var cornArr = [];
		var edgeArr = [];
		iterFill(0, 0, 0, parity, cornMemo, cornCandidates, 3, cornArr);
		iterFill(0, 0, 0, parity, edgeMemo, edgeCandidates, 2, edgeArr);
		var cc = new mathlib.CubieCube();
		for (var i = 0; i < 8; i++) {
			cc.ca[i] = cornArr[i][1] * 8 + cornArr[i][0];
		}
		for (var i = 0; i < 12; i++) {
			cc.ea[i] = edgeArr[i][0] * 2 + edgeArr[i][1];
		}
		return cc.toFaceCube();
	}

	function genPatternGroup(solved) {
		var params = calcPattern(solved, solved);
		var cornCnts = params[0];
		var edgeCnts = params[1];
		var cornMemo = params[2];
		var edgeMemo = params[3];
		var cornCandidates = params[4];
		var edgeCandidates = params[5];
		var targetSize = cornCnts[0] * edgeCnts[0] + cornCnts[1] * edgeCnts[1];
		var sgs = null;
		do {
			var parity = Math.random() < cornCnts[1] * edgeCnts[1] / (cornCnts[0] * edgeCnts[0] + cornCnts[1] * edgeCnts[1]) ? 1 : 0;
			var cornArr = [];
			var edgeArr = [];
			iterFill(0, 0, 0, parity, cornMemo, cornCandidates, 3, cornArr);
			iterFill(0, 0, 0, parity, edgeMemo, edgeCandidates, 2, edgeArr);
			var cc = new mathlib.CubieCube();
			for (var i = 0; i < 8; i++) {
				cc.ca[i] = cornArr[i][1] * 8 + cornArr[i][0];
			}
			for (var i = 0; i < 12; i++) {
				cc.ea[i] = edgeArr[i][0] * 2 + edgeArr[i][1];
			}
			var perm = cc.toPerm();
			if (!sgs) {
				sgs = new grouplib.SchreierSims([perm]);
			} else {
				sgs.extend([perm]);
			}
			DEBUG && console.log('[pat3x3] gen group ', sgs.size(), targetSize);
		} while (sgs.size() < targetSize);
		return sgs;
	}

	function createFaceletEditor(options) {
		var width = 30;
		var offxs = [1, 2, 1, 1, 0, 3, 7.25];
		var offys = [0, 1, 1, 2, 1, 1, 0.50];
		var selXYs = [[-0.7, -0.7, 0.7, 0.7], [-0.7, 0.7, 0.7, -0.7]];
		var offw = 3.3;
		var canvas = $('<canvas>');
		if (!canvas[0].getContext) {
			return;
		}
		var ctx = canvas[0].getContext('2d');
		var selectPre = $('<select style="font-size:0.75em;">');
		var solvedState = mathlib.SOLVED_FACELET;
		var selColor = options.selColor;
		var colors = options.colors;
		var palette = options.palette;
		var stateRE = options.stateRE;
		var onChange = options.onChange || $.noop;

		function procClick(e) {
			var rect = canvas[0].getBoundingClientRect();
			var cordX = e.offsetX / width * canvas[0].width / rect.width;
			var cordY = e.offsetY / width * canvas[0].height / rect.height;

			for (var face = 0; face < 6; face++) {
				var i = Math.floor(cordX - offxs[face] * offw);
				var j = Math.floor(cordY - offys[face] * offw);
				if (i >= 0 && i < 3 && j >= 0 && j < 3) {
					if (options.noCenter && i == 1 && j == 1) {
						return;
					}
					var tmp = solvedState.split('');
					tmp[face * 9 + 3 * j + i] = selColor;
					setState(tmp.join(''));
				}
			}
			var i = cordX - offxs[6];
			var j = cordY - offys[6];
			if (i >= 0 && i < 5 && j >= 0 && j < 2) {
				selColor = palette[~~i * 2 + ~~j];
				$.ctxDrawPolygon(ctx, colors[selColor], selXYs, [width, 1.5, 1.5]);
			}
		}

		function drawFacelet(face, i, j) {
			$.ctxDrawPolygon(ctx, colors[solvedState[face * 9 + j * 3 + i]], [
				[i, i, i + 1, i + 1],
				[j, j + 1, j + 1, j]
			], [width, offxs[face] * offw + 0.1, offys[face] * offw + 0.1]);
		}

		function drawCube() {
			var imgSize = kernel.getProp('imgSize') / 48;
			canvas.width(39 * imgSize + 'em');
			canvas.height(29 * imgSize + 'em');
			canvas.attr('width', 39 * 3 / 9 * width + 1);
			canvas.attr('height', 29 * 3 / 9 * width + 1);
			for (var face = 0; face < 6; face++) {
				for (var i = 0; i < 3; i++) {
					for (var j = 0; j < 3; j++) {
						drawFacelet(face, i, j);
					}
				}
			}
			for (var i = 0; i < 5; i++) {
				for (var j = 0; j < 2; j++) {
					$.ctxDrawPolygon(ctx, colors[palette.charAt(i * 2 + j)], [
						[i, i, i + 1, i + 1],
						[j, j + 1, j + 1, j]
					], [width, 7.25, 0.5]);
				}
			}
			$.ctxDrawPolygon(ctx, colors[selColor], selXYs, [width, 1.5, 1.5]);
		}

		function selectChange() {
			var state = selectPre.val();
			selectPre.val('');
			kernel.blur();
			if (state == '') {
				return;
			}
			if (state == 'input') {
				state = prompt('U1U2...U9R1..R9F1..D1..L1..B1..B9', solvedState);
				if (state == null) {
					return;
				}
				if (!stateRE.exec(state)) {
					logohint.push(LGHINT_INVALID);
					return;
				}
			}
			setState(state);
		}

		function setState(state) {
			if (solvedState == state) {
				return;
			}
			solvedState = state;
			drawCube();
			onChange(solvedState);
		}

		selectPre.append($('<option>').val('').html('Edit subset'));
		for (var subset in options.presets) {
			selectPre.append($('<option>').val(options.presets[subset]).html(subset));
		}
		selectPre.append($('<option>').val('input').html('...'));

		return {
			getSelectPre: function() {
				return selectPre.rechg(selectChange);
			},
			getCanvas: function() {
				return canvas.unbind('mousedown').bind('mousedown', procClick);
			},
			setState: setState,
			getState: function() {
				return solvedState;
			}
		};
	}

	var ret = {
		calcPattern: calcPattern,
		genPattern: genPattern,
		genPatternGroup: genPatternGroup
	};
	if (ISCSTIMER) {
		ret.createFaceletEditor = createFaceletEditor;
	}
	return ret;
})();
