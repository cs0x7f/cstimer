"use strict";
execMain(function() {
	var resultSpan = $('<span>');
	var presets = {
		'3x3x3': mathlib.SOLVED_FACELET,
		'Empty': '****U********R********F********D********L********B****',
		'U&D': 'UUUUUUUUU****R********F****DDDDDDDDD****L********B****',
	};
	var colors = {
		'U': '#fff',
		'R': '#f00',
		'F': '#0d0',
		'D': '#ff0',
		'L': '#fa0',
		'B': '#00f',
		'*': '#777'
	};
	var params = [[0, 0], [0, 0]];
	var editor;

	function calcParams() {
		var solvedState = editor.getState();
		if (params[6] != solvedState) {
			params = pat3x3.calcPattern(solvedState);
			params[6] = solvedState;
		}
		var totalCnts = params[0][0] * params[1][0] + params[0][1] * params[1][1];
		var prob = totalCnts / 43252003274489856000;
		resultSpan.html(
			'p=' + (totalCnts == 0 ? 0 : prob < 1e-3 ? prob.toExponential(3) : Math.round(prob * 1000000) / 10000 + '%') +
			(prob < 1e-8 ? ('<br>N=' + (totalCnts > 1e8 ? totalCnts.toExponential(3) : totalCnts)) : '')
		).unbind('click');
		if (kernel.getProp('scrType') != 'nocache_333patspec') {
			resultSpan.addClass('click').click(function() {
				kernel.setProp('scrType', 'nocache_333patspec');
			});
		} else {
			resultSpan.removeClass('click');
		}
	}

	function genPatRndState() {
		var totalCnts = params[0][0] * params[1][0] + params[0][1] * params[1][1];
		if (totalCnts == 0) {
			return scramble_333.getRandomScramble();
		}
		var facelet = pat3x3.genPattern.apply(null, params);
		if (totalCnts == 1 && facelet == mathlib.SOLVED_FACELET) {
			return scramble_333.getRandomScramble();
		}
		while (facelet == mathlib.SOLVED_FACELET) {
			facelet = pat3x3.genPattern.apply(null, params);
		}
		var solution = scramble_333.genFacelet(facelet);
		return solution.replace(/ +/g, ' ');
	}

	function execFunc(fdiv) {
		if (!fdiv) {
			return;
		}
		if (!tools.isPuzzle('333')) {
			fdiv.html(IMAGE_UNAVAILABLE);
			return;
		}
		fdiv.empty().append($('<table>').append(
			$('<tr>').append(
				$('<td>').append(editor.getSelectPre()),
				$('<td>').append(resultSpan)
			),
			$('<tr>').append(
				$('<td colspan=2>').append(editor.getCanvas())
			)
		));
		calcParams();
	}

	scrMgr.reg('nocache_333patspec', genPatRndState);

	$(function() {
		editor = pat3x3.createFaceletEditor({
			presets: presets,
			colors: colors,
			selColor: '*',
			palette: 'URFDLB****',
			stateRE: /^[URFDLB*]{54}$/,
			noCenter: true,
			onChange: calcParams
		});
		if (!editor) {
			return;
		}
		editor.setState(presets['U&D']);
		tools.regTool('pat3x3', TOOLS_SOLVERS + '>' + TOOLS_333PATS, execFunc);
	});
});
