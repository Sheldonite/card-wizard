import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flags = new Set(args.filter(arg => arg.startsWith('--')));
const paths = args.filter(arg => !arg.startsWith('--'));
const embedMusic = flags.has('--embed-music');
const web = flags.has('--web') || !(flags.has('--standalone') || embedMusic || paths.length);
if (paths.length > 1 || [...flags].some(flag => !['--web', '--standalone', '--embed-music'].includes(flag))
  || (flags.has('--web') && (flags.has('--standalone') || embedMusic))) {
  throw new Error('Usage: node build.mjs [--web | --standalone] [--embed-music] [output.html]');
}

const defaultName = web ? 'index.html' : 'standalone.html';
const output = resolve(paths[0] || join(project, 'dist', defaultName));
if (output === join(project, 'index.html')) throw new Error('Choose an output other than the source index.html.');
const destination = dirname(output);
const read = name => readFileSync(join(project, name), 'utf8');
const stylesheetTag = /^[ \t]*<link rel="stylesheet" href="([^"]+)">\r?\n?/gm;
const scriptTag = /[ \t]*<script\b[^>]*\bsrc=(["'])([^"']+)\1[^>]*><\/script>(?:\r?\n)?/gi;
const external = path => /^(?:data:|https?:|\/\/|#)/i.test(path);
const soundtrack = { play: 'table.mp3', menu: 'rewards.wav', boss: 'boss.mp3' };
const mime = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };

function bundle(extension, parts) {
  const source = parts.join(extension === 'js' ? '\n;\n' : '\n');
  const hash = createHash('sha256').update(source).digest('hex').slice(0, 12);
  const filename = `game-${hash}.${extension}`;
  writeFileSync(join(destination, filename), source);
  return filename;
}

// Keep the bundles next to the HTML so CSS and JavaScript resolve the same asset paths.
function buildWeb(html) {
  const styles = [...html.matchAll(stylesheetTag)].map(([, path]) => path).filter(path => !external(path));
  const scripts = [...html.matchAll(scriptTag)].map(([, , path]) => path).filter(path => !external(path));
  const css = bundle('css', styles.map(read));
  const js = bundle('js', scripts.map(read));
  if (destination !== project) {
    for (const directory of ['art', 'assets']) cpSync(join(project, directory), join(destination, directory), { recursive: true });
  }
  return html.replace(stylesheetTag, (match, name) => {
    if (external(name)) return match;
    return name === styles[0] ? `  <link rel="stylesheet" href="${css}">\n` : '';
  }).replace(scriptTag, (match, _, name) => {
    if (external(name)) return match;
    return name === scripts[0] ? `  <script defer src="${js}"></script>\n` : '';
  });
}

function embed(name) {
  const type = mime[extname(name)];
  if (!type) throw new Error('Unsupported game asset ' + name);
  return 'data:' + type + ';base64,' + readFileSync(join(project, name)).toString('base64');
}

function buildStandalone(html) {
  const portraitDirectories = {
    '': '.png',
    'familiars/': '.png',
    'card-styles/': '.jpg',
    'card-style-courts/': '.png',
    'card-sets/': '.jpg',
    'card-set-courts/': '.png'
  };
  const portraits = {};
  for (const [directory, extension] of Object.entries(portraitDirectories)) {
    const path = 'art/' + directory;
    if (!existsSync(join(project, path))) continue;
    for (const file of readdirSync(join(project, path))) {
      if (file.endsWith(extension)) portraits[directory + file.slice(0, -extension.length)] = embed(path + file);
    }
  }
  const scripts = ['window.CWEmbeddedArt = ' + JSON.stringify(portraits) + ';'];
  if (embedMusic) {
    const music = {};
    for (const [scene, name] of Object.entries(soundtrack)) {
      const asset = 'music/' + name;
      if (existsSync(join(project, asset))) music[scene] = embed(asset);
    }
    scripts.push('window.CWEmbeddedMusic = ' + JSON.stringify(music) + ';');
  }

  html = html.replace(stylesheetTag, (match, name) => {
    if (external(name)) return match;
    const css = read(name).replace(/url\(\s*(?:(["'])([^"']+)\1|([^)"'\s]+))\s*\)/g, (url, _, quoted, unquoted) => {
      const path = quoted ?? unquoted;
      return external(path) ? url : 'url("' + embed(path) + '")';
    });
    return '  <style>\n' + css + '\n</style>\n';
  }).replace(scriptTag, (match, _, name) => {
    if (external(name)) return match;
    scripts.push(read(name));
    return '';
  }).replace(/(src|href)="((?:art|assets)\/[^"]+)"/g, (_, attr, path) => attr + '="' + embed(path) + '"');
  return html.replace('</body>', () => '<script>\n' + scripts.join('\n;\n').replace(/<\/script/gi, '<\\/script') + '\n</script>\n</body>');
}

function copyMusic() {
  const source = join(project, 'music');
  const target = join(destination, 'music');
  if (target === source || !existsSync(source)) return;
  mkdirSync(target, { recursive: true });
  for (const file of Object.values(soundtrack)) {
    if (existsSync(join(source, file))) copyFileSync(join(source, file), join(target, file));
  }
}

mkdirSync(destination, { recursive: true });
const source = read('index.html');
const html = web ? buildWeb(source) : buildStandalone(source);
if (!embedMusic) copyMusic();
writeFileSync(output, html);
console.log(output);
