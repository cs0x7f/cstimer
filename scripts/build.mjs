import {readFileSync, mkdirSync, writeFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';

const read = file => readFileSync(file, 'utf8');
const hash = createHash('sha256');
for (const dir of ['js', 'css', 'lang']) mkdirSync('dist/local/' + dir, {recursive:true});
function emit(file, data) {
	if (file.endsWith('.js')) new Script(data, {filename:file});
	hash.update(data);
	writeFileSync('dist/local/' + file, data);
}

// Use the same ordered sources as the Closure build, including the worker.
const make = read('Makefile').replace(/\\\r?\n/g, ' ');
const bundles = {};
for (const [key, file] of [['timerSrc','cstimer'], ['timerExtSrc','cstimer_ext']]) {
	const list = make.split('\n').find(line => line.startsWith(key + ' ='));
	const sources = list.split(',')[1].split(')')[0].trim().split(/\s+/);
	bundles[file] = sources.map(path => read('src/js/' + path)).join('\n;\n')
		.replace('const DEBUGM = true;', 'const DEBUGM = false;');
	hash.update(bundles[file]);
}
emit('js/jquery.min.js', read('dist/js/jquery.min.js'));
emit('css/style.css', read('src/css/style.css'));
emit('cstimer512x512.png', readFileSync('dist/cstimer512x512.png'));

const det = read('src/lang/langDet.php');
const version = det.match(/\$version = "([^"]+)"/)[1];
const languages = det.match(/var LANG_SET = '\|([^']+)'/)[1].split('|');
for (const lang of languages) {
	const path = 'src/lang/' + lang;
	const help = read(existsSync(path + '.php') ? path + '.php' : 'src/lang/en-us.php')
		.replace(/<\?php include\('(lang|color).php'\)\s*;?\s*\?>/g, (_, name) => read('src/lang/' + name + '.php'))
		.replace(/<\?php echo \$version;\s*\?>/g, version);
	emit('lang/' + lang + '.js', read(path + '.js') + '\nvar timerHelp = ' + JSON.stringify(help) + ';');
}
const revision = hash.copy().digest('hex').slice(0,16);
// Both the scramble worker and the lazy extension must match the main script.
emit('js/cstimer.js', bundles.cstimer.replace(/'js\/cstimer(_ext)?\.js'/g, "'js/cstimer$1.js?v=" + revision + "'"));
emit('js/cstimer_ext.js', bundles.cstimer_ext);
const header = `<link rel="icon" href="cstimer512x512.png"><title>csTimer</title>
<script>
var CSTIMER_VERSION = '${version}';
${det.match(/var LANG_SET = .*\r?\nvar LANG_STR = .*/)[0]}
var available = LANG_SET.split('|').slice(1);
var requested = new URLSearchParams(location.search).get('lang') ||
	(document.cookie.match(/(?:^|; )lang=([^;]+)/) || [])[1];
if (!requested || requested === 'auto') requested = navigator.language.toLowerCase();
var LANG_CUR = available.includes(requested) ? requested :
	available.find(function(lang) { return lang.slice(0,2) === requested.slice(0,2); }) || 'en-us';
document.write('<script src="lang/' + LANG_CUR + '.js?v=${revision}"><\\/script>');
</script>`;
const html = read('dist/timer.php').split('</html>')[0]
	.replace(/(css\/style\.css|js\/(?:jquery\.min|cstimer)\.js)(?=["'])/g, '$1?v=' + revision)
	.replace(/<\?php include\('lang\/langDet.php'\);\?>/, () => header)
	.replace(/<\?php include\('lang\/'.*?\.php'\) \?>/, '<script>document.getElementById("about").innerHTML = timerHelp</script>')
	.replace(/<\?php[^]*?\?>/g, '')
	.replace(' manifest="cache.manifest"', '').replace(/<link rel="manifest".*/, '');
if (!html.includes('document.getElementById("about").innerHTML = timerHelp')) throw Error('Unexpected timer template');
emit('index.html', html + '</html>');
const assets = ['css/style.css','js/jquery.min.js','js/cstimer.js','js/cstimer_ext.js',...languages.map(lang=>'lang/'+lang+'.js')];
const urls = ['.', ...assets.map(path=>path+'?v='+revision)];
const sw = 'const urls = ' + JSON.stringify(urls) + ';\n' +
	'const build = "' + hash.copy().digest('hex') + '";\n' + read('scripts/pages-worker.js');
emit('sw.js', sw);
