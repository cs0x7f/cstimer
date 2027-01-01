// Run inside the browser. Reference model follows Alg Trainer's sq1_engine.py.
export function verifyTraining() {
	function play(text, layers = [[0,1,1,2,3,3,4,5,5,6,7,7],[8,8,9,10,10,11,12,12,13,14,14,15]]) {
		for (const token of text.split(/\s+/)) {
			if (token === '/') {
				if (layers.some(a=>a[0]===a[11] || a[5]===a[6])) throw Error('Blocked slice '+text);
				layers = layers.map((a,i)=>layers[1-i].slice(0,6).concat(a.slice(6)));
			} else {
				const turns = JSON.parse('['+token.slice(1,-1)+']');
				layers = layers.map((a,i)=>a.map((_,j)=>a[(j+turns[i]+12)%12]));
			}
		}
		return layers;
	}
	function snapshot(layers) {
		return layers.map(a=>a.flatMap((p,i)=>p===a[(i+11)%12] ? [] : [[i,Number(p>=8)]]));
	}
	function pattern(shape) {
		return [0,1].map(invert=>shape.map(layer=>{
			const pairs = layer.map(([start,c],i)=>[(layer[(i+1)%layer.length][0]+12-start)%12,c^invert]);
			const rotations = pairs.map((_,i)=>pairs.slice(i).concat(pairs.slice(0,i)));
			return rotations.sort()[0].map(p=>p.join('')).join('');
		}).join('/')).sort()[0].replace(/[12]([01])/g,'$1');
	}
	const home = play('(0,0)');
	const same = (a,b)=>JSON.stringify(a)===JSON.stringify(b);
	const rotate = (a,i)=>a.slice(i).concat(a.slice(0,i));
	const cyclic = (a,b)=>a.some((_,i)=>same(rotate(a,i),b));
	const cubeShape = state=>snapshot(state).every(layer=>layer.length===8 &&
		layer.every(([start],i)=>(layer[(i+2)%8][0]-start+12)%12===3));
	const cuts = a=>a[0]!==a[11] && a[5]!==a[6];
	const corner = p=>p<8 ? p%2===1 : p%2===0;
	const pblKey = state=>state.map(layer=>layer.map((_,i)=>rotate(layer,i).join(',')).sort()[0]).join('/');
	const seenPbl = new Set([pblKey(home)]);
	const solvedSquare = new sq1.SqCubie().toString();
	function squareGoal(key,state) {
		if (!cubeShape(state)) return false;
		if (key==='sqcs') return true;
		if (key==='sqpbl') return same(state,home);
		if (key==='sqep') return state.every((a,i)=>cyclic(home[i],a));
		return state.every((a,i)=>{
			if (key==='sqcp' && !cyclic(home[i].filter(corner),a.filter(corner))) return false;
			return a.every(p=>key==='sqco' && !corner(p) || Number(p>=8)===i);
		});
	}
	function square(text,sc=new sq1.SqCubie()) {
		for (const token of text.split(' ')) {
			if (token==='/') sc.doMove(0);
			else {
				const [u,d]=token.slice(1,-1).split(',').map(Number);
				if (u) sc.doMove((u+12)%12);
				if (d) sc.doMove(-((d+12)%12));
			}
		}
		// Match the reference indexing and piece labels, including the opposite cut on top.
		const labels=[4,5,6,7,0,1,2,3,9,8,11,10,13,12,15,14];
		const layers=home.map((a,i)=>a.map((_,j)=>labels[sc.pieceAt(i?12+j:(6+j)%12)]));
		return {sc,layers};
	}
	function cube(text) {
		const c=new mathlib.CubieCube();
		for (const token of text.split(' ').filter(Boolean)) {
			if (!/^[URFDLBurfdlbMESxyz](2'?|')?$/.test(token)) throw Error(token);
			c.selfMoveStr(token.replace("2'","2").replace(/^[urfdlb]/,m=>m.toUpperCase()+'w'));
		}
		return c;
	}
	function fto(text) {
		const F=ftosolver.FtoCubie;
		let c=new F();
		for (const token of text.split(' ').filter(Boolean)) {
			const axis=['U','F','BR','BL','D','B','R','L'].indexOf(token.replace("'",""));
			if (axis<0) throw Error(token);
			c=F.FtoMult(c,F.moveCube[2*axis+Number(token.endsWith("'"))],null);
		}
		return c.toFaceCube().join('');
	}
	const solvedCube=['','U','U2',"U'"].map(t=>cube(t).toFaceCube());
	const ftoTurns=['','U',"U'"];
	const solvedFto=ftoTurns.map(fto);
	const counts={};
	for (const [key,rows] of Object.entries(trainingCases)) {
		const type='nocache_'+key;
		const puzzle=key.startsWith('sq')?'sq1':key.startsWith('333')?'333':'fto';
		if (tools.puzzleType(type)!==puzzle) throw Error('Wrong renderer '+key);
		const stages={};
		if (key==='fto2l3t'||key==='fto3l3t') {
			for (const [,,group,setup] of rows) {
				stages[group] ||= new Set();
				for (const turn of ftoTurns) stages[group].add(fto(setup+' '+turn));
			}
		}
		let total=0;
		const slots=key==='333f2l'?['FR','FL','BL','BR']:['FR'];
		for (const [index,row] of rows.entries()) for (const slot of slots) {
			const [id,,group,setup,solution,signature]=row;
			const base=algTrainer.variant(key,index,0,slot);
			if (slot==='FR' && ((setup && setup!==base.scramble)||solution!==base.solution)) throw Error('Source '+id);
			const baseSquare = puzzle==='sq1' ? play(setup) : null;
			const pblPosition = key==='sqpbl' ? pblKey(baseSquare) : null;
			if (pblPosition) {
				if (seenPbl.has(pblPosition)) throw Error('Duplicate PBL case '+id);
				seenPbl.add(pblPosition);
			}
			for (const [phase,turn] of algTrainer.alignments(key,row).entries()) {
				const item=algTrainer.variant(key,index,phase,slot);
				const s=item.scramble, a=item.solution;
				function check(test,label) {
					if (!test) throw Error([id,slot,phase,label,s,a].join(' | '));
				}
				if (puzzle==='sq1') {
					const ref=play(s), start=square(s);
					check(same(ref,start.layers),'SqCubie');
					check(same(ref,play('('+turn.join(',')+')',baseSquare)),'alignment');
					if (phase) check(ref.every(cuts),'slice boundaries');
					if (key==='sqcs') {
						const sig=snapshot(ref).map(layer=>{
							const widths=layer.map(([p],i)=>(layer[(i+1)%layer.length][0]-p+12)%12);
							return widths.map((_,i)=>rotate(widths,i).join('')).sort()[0];
						}).join('/');
						check(sig===signature,'shape '+sig+' vs '+signature);
					}
					if (key==='sqobl') check(pattern(snapshot(ref))===signature,'pattern');
					const result=square(a,start.sc);
					check(same(result.layers,play(a,ref)) && squareGoal(key,result.layers),'stage');
					if (pblPosition) {
						check(cubeShape(ref) && ref.every((layer,i)=>layer.every(p=>Number(p>=8)===i)) &&
							pblKey(ref)===pblPosition,'PBL case identity');
						check(result.sc.toString()===solvedSquare,'PBL layers and equator');
					}
				} else if (puzzle==='333') {
					const c=cube(s+' '+a);
					const start=cube(s);
					check(start.toFaceCube()===cube(base.scramble+' '+turn).toFaceCube(),'alignment');
					if (key==='333f2l') {
						const target=slots.indexOf(slot);
						check(start.ca.slice(4).every((v,i)=>i===target || v===i+4) &&
							start.ea.slice(4).every((v,i)=>i===target+4 || v===2*(i+4)), 'slot');
					}
					if (key==='333zbls') {
						check(c.ea.slice(4).every((v,i)=>v===2*(i+4)) && c.ca.slice(4).every((v,i)=>v===i+4) &&
							c.ea.every(v=>v%2===0),'F2L + EO');
					} else check(solvedCube.includes(c.toFaceCube()),'solved up to U');
				} else {
					const result=fto(s+' '+a);
					check(fto(s)===fto(setup+' '+turn),'alignment');
					const next=group==='PF'?(key==='fto2l3t'?'TCP':'TL'):group==='TL'?'LT':null;
					check(next?stages[next].has(result):solvedFto.includes(result),next||'solved up to U');
				}
				const svg=image.draw([type,s,0]);
				check(svg && svg.width>0 && svg.height>0 && !svg.render().includes('NaN'),'image');
				total++;
			}
		}
		counts[key]=[rows.length,total];
	}
	return counts;
}
