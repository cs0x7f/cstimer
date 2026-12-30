// Training is installed by scramble.js before the two-level menu is created.
var algTrainer = ISCSTIMER && execMain(function() {
	var slots = ['FR', 'FL', 'BL', 'BR'];
	var turns = [0, 3, 6, -3];
	var sets = {};
	var prefix = 'nocache_';

	function inverse(move) {
		return move.endsWith('2') ? move : move.endsWith("'") ? move.slice(0, -1) : move + "'";
	}

	// Rotate the FR algorithm around the vertical axis, including wide and slice moves.
	function rotateSlot(move, slot) {
		var faces = 'RFLBrflbMSxz';
		var next = 'FLBRflbrSMzx';
		for (var i = 0; i < slots.indexOf(slot); i++) {
			var axis = faces.indexOf(move[0]);
			if (axis < 0) break;
			if (move[0] == 'M' || move[0] == 'z') move = inverse(move);
			move = next[axis] + move.slice(1);
		}
		return move;
	}

	function turnPair(text, u, d, first) {
		if (!u && !d) return text;
		function pair(a, b) {
			return '(' + ((a + u + 17) % 12 - 5) + ',' + ((b + d + 17) % 12 - 5) + ')';
		}
		if (first && text.startsWith('/')) return pair(0, 0) + ' ' + text;
		if (!first && text.endsWith('/')) return text + ' ' + pair(0, 0);
		var pattern = first ? /^\((-?\d+),(-?\d+)\)/ : /\((-?\d+),(-?\d+)\)$/;
		return text.replace(pattern, function(_, a, b) { return pair(+a, +b); });
	}

	function alignments(key, row) {
		if (key.startsWith('333')) return ['', 'U', 'U2', "U'"];
		if (key.startsWith('fto')) return ['', 'U', "U'"];
		if (key == 'sqcp' || key == 'sqep') return turns.map(function(n) { return [n, n]; });
		// In PBL, independent quarter turns preserve both layer permutations up to alignment.
		var layers = [turns, turns];
		if (key == 'sqcs') {
			// A non-square layer can only turn to a position with both cuts clear.
			layers = row[6].map(function(starts) {
				return starts.filter(function(i) { return starts.includes((i + 6) % 12); })
					.map(function(i) { return i > 6 ? i - 12 : i; });
			});
		}
		var pairs = [[0, 0]];
		layers[0].forEach(function(u) {
			layers[1].forEach(function(d) {
				if (u || d) pairs.push([u, d]);
			});
		});
		return pairs;
	}

	function variant(key, index, phase, slot) {
		var row = trainingCases[key][index];
		var setup = row[3], solution = row[4];
		if (!setup) {
			var moves = solution.split(' ');
			if (key == '333f2l') moves = moves.map(function(m) { return rotateSlot(m, slot); });
			solution = moves.join(' ');
			setup = moves.reverse().map(inverse).join(' ');
		}
		if (phase) {
			var turn = alignments(key, row)[phase];
			if (Array.isArray(turn)) {
				setup = turnPair(setup, turn[0], turn[1], false);
				solution = turnPair(solution, -turn[0], -turn[1], true);
			} else {
				setup += ' ' + turn;
				solution = inverse(turn) + ' ' + solution;
			}
		}
		return {key: key, index: index, slot: slot, scramble: setup, solution: solution};
	}

	function aufKey(key) {
		return key == 'sqobl' ? 'oblAUF' : 'auf_' + key;
	}

	function generate(key, index) {
		var rows = trainingCases[key];
		if (index == null) index = mathlib.rn(rows.length);
		var phase = kernel.getProp(aufKey(key), false) ? mathlib.rn(alignments(key, rows[index]).length) : 0;
		var item = variant(key, index, phase, kernel.getProp('trainingSlot', 'FR'));
		item.auf = kernel.getProp(aufKey(key), false);
		return item;
	}

	function register(key) {
		var rows = trainingCases[key];
		var type = prefix + key;
		sets[type] = key;
		var names = rows.map(function(row) {
			// The native filter uses the first hyphen as a group separator.
			var group = row[2].replace(/^oll-/, '').replace(/-/g, '‑');
			return group ? group + '-' + row[1] : row[1].replace(/-/g, '‑');
		});
		function preview(index, img) {
			var item = variant(key, index, 0, kernel.getProp('trainingSlot', 'FR'));
			var svg = image.draw([type, item.scramble, 0]);
			if (svg) img.attr('src', 'data:image/svg+xml;base64,' + btoa(svg.render()));
		}
		scrMgr.reg(type, function(_, len, state) {
			return generate(key, state).scramble;
		}, [names, mathlib.valuedArray(rows.length, 1), preview]);
		var label = key.replace(/^(sq|333|fto)/, '').toUpperCase().replace(/^([123])L3T$/, '$1-Look L3T');
		if (key == 'sqobl') {
			label = forkText.oblTrainer;
		}
		return [label, type, 0];
	}

	function install(menu) {
		function add(anchor, keys) {
			for (var group of menu) {
				var pos = group[1].findIndex(function(entry) { return entry[1] == anchor; });
				if (pos < 0) continue;
				group[1].splice.apply(group[1], [pos + 1, 0].concat(keys.map(register)));
				return;
			}
		}
		add('sq1pll', ['sqobl','sqcs','sqeo','sqco','sqep','sqcp','sqpbl']);
		add('333custom', ['333f2l','333oll','333pll','333zbll','333zbls']);
		add('ftocorn', ['ftol2c','ftolbt','fto1l3t','fto2l3t','fto3l3t']);
	}

	function mount(div, replace) {
		var panel = $('<div id="trainingPanel">').hide().appendTo(div);
		var name = $('<strong>').appendTo(panel);
		var slot = $('<select>').attr('aria-label', forkText.slot);
		slots.forEach(function(s) { slot.append($('<option>').text(s)); });
		var slotLabel = $('<label>').append(forkText.slot + ' ', slot).appendTo(panel);
		var auf = $('<input type="checkbox">');
		var aufLabel = $('<label>').append(auf, ' AUF').appendTo(panel);
		var reveal = $('<button type="button">').appendTo(panel);
		var answer = $('<div class="trainingAnswer">').appendTo(panel);
		var current;
		function toggle(show) {
			answer.toggle(show);
			reveal.text(show ? forkText.hideSolution : forkText.solution);
		}
		reveal.click(function() {
			toggle(!answer.is(':visible'));
			kernel.blur();
		});
		slot.add(auf).change(function() {
			kernel.setProp(this == slot[0] ? 'trainingSlot' : aufKey(current.key),
				this == slot[0] ? this.value : this.checked);
			replace(generate(current.key, current.index));
			kernel.blur();
		});
		return function(item, previous) {
			current = item;
			div.toggleClass('trainingActive', !!item);
			panel.toggle(!!item);
			if (!item) return;
			var row = trainingCases[item.key][item.index];
			var group = row[2].replace(/^oll-/, '');
			var next = group == 'PF' ? (item.key == 'fto2l3t' ? 'TCP' : 'TL') : group == 'TL' ? 'LT' : '';
			name.text((group && !row[1].startsWith(group) ? group + ' · ' : '') + row[1] + (next ? ' → ' + next : ''));
			slotLabel.toggle(item.key == '333f2l');
			slot.val(item.slot).prop('disabled', !!previous);
			aufLabel.toggle(alignments(item.key, row).length > 1);
			auf.prop('checked', item.auf).prop('disabled', !!previous);
			answer.text(item.solution);
			toggle(false);
		};
	}
	return {install: install, mount: mount, sets: sets, generate: generate, variant: variant, alignments: alignments};
});
