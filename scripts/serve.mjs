import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';

const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png'};
export const server = createServer(async (req,res) => {
	const path = new URL(req.url,'http://localhost').pathname.replace(/^\/(cstimer1\/)?/, '') || 'index.html';
	const type = types[extname(path)];
	if (type && /^(?:(?:js|css|lang)\/)?[\w.-]+$/.test(path)) {
		const data = await readFile('dist/local/' + path).catch(() => null);
		if (data) return res.writeHead(200, {'Content-Type':type}).end(data);
	}
	res.writeHead(404).end();
});
if (import.meta.main) server.listen(8080,'127.0.0.1',()=>console.log('http://localhost:8080/cstimer1/'));
