import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('./public/',import.meta.url);
const read = file => readFile(new URL(file,root),'utf8');
const embedded = async (file,mime) =>
  'data:' + mime + ';base64,' + (await readFile(new URL(file,root))).toString('base64');

const modules = ['domain','journal','catalog','sync','view','app'];
const imports = {};
for (const name of modules) {
  const source = (await read(name + '.js')).replace(/from '\.\/([a-z]+)\.js'/g,"from 'gymlog/$1'");
  imports['gymlog/' + name] = 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
}

const css = (await read('app.css')).replaceAll('./hero.jpg',await embedded('hero.jpg','image/jpeg'));
const icon = await embedded('icon-192.png','image/png');
const bootstrap = '<script type="importmap">' + JSON.stringify({ imports }) + '</script>\n' +
  '  <script type="module">import "gymlog/app";</script>';
const html = (await read('index.html'))
  .replace(/^\s*<link rel="(?:manifest|apple-touch-icon)"[^>]+>\n/gm,'\n')
  .replace('<link rel="icon" href="./icon-192.png">','<link rel="icon" href="' + icon + '">')
  .replace('<link rel="stylesheet" href="./app.css">',() => '<style>\n' + css + '\n</style>')
  .replace('<script type="module" src="./app.js"></script>',() => bootstrap);

const filename = process.argv[2] ?? 'GymLog.html';
await writeFile(filename,html);
console.log('Zapisano ' + filename);
