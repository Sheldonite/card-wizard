import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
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
const shellFile = basename(output);
const manifestFile = shellFile === 'index.html' ? 'manifest.webmanifest' : `${shellFile}.webmanifest`;
const read = name => readFileSync(join(project, name), 'utf8');
const stylesheetTag = /^[ \t]*<link rel="stylesheet" href="([^"]+)">\r?\n?/gm;
const scriptTag = /[ \t]*<script\b[^>]*\bsrc=(["'])([^"']+)\1[^>]*><\/script>(?:\r?\n)?/gi;
const webAppTags = /^[ \t]*<!-- web app -->\r?\n([\s\S]*?)^[ \t]*<!-- \/web app -->\r?\n?/m;
const external = path => /^(?:data:|https?:|\/\/|#)/i.test(path);
const soundtrack = {
  play: 'table.mp3', menu: 'rewards.wav', boss: 'boss.mp3',
  'boss:eclipse': 'boss-eclipse.mp3'
};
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
  const js = bundle('js', [...scripts.map(read), read('offline-install.js')]);
  if (destination !== project) {
    for (const directory of ['art', 'assets']) cpSync(join(project, directory), join(destination, directory), { recursive: true });
  }
  html = html.replace(webAppTags, (_, tags) => tags.replace('manifest.webmanifest', encodeURIComponent(manifestFile)))
    .replace(stylesheetTag, (match, name) => {
    if (external(name)) return match;
    return name === styles[0] ? `  <link rel="stylesheet" href="${css}">\n` : '';
  }).replace(scriptTag, (match, _, name) => {
    if (external(name)) return match;
    return name === scripts[0] ? `  <script defer src="${js}"></script>\n` : '';
  });
  return { html, bundles: [css, js] };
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

  html = html.replace(webAppTags, '').replace(stylesheetTag, (match, name) => {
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
  const target = join(destination, 'music');
  const tracks = Object.values(soundtrack).map(file => `music/${file}`).filter(file => existsSync(join(project, file)));
  if (destination !== project && tracks.length) {
    mkdirSync(target, { recursive: true });
    for (const file of tracks) copyFileSync(join(project, file), join(destination, file));
  }
  return tracks;
}

function assetFiles(directory) {
  return readdirSync(join(project, directory), { withFileTypes: true }).flatMap(entry => {
    const path = `${directory}/${entry.name}`;
    return entry.isDirectory() ? assetFiles(path) : [path];
  });
}

function writeOfflineRelease(bundles, tracks) {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  manifest.start_url = `./${encodeURIComponent(shellFile)}`;
  const manifestPath = join(destination, manifestFile);
  if (manifestPath !== join(project, 'manifest.webmanifest')) {
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  }

  const assets = [manifestFile, ...bundles];
  const art = [...assetFiles('art'), ...assetFiles('assets')].sort();
  const worker = read('offline-worker.js');
  function digest(files, seed = '') {
    const hash = createHash('sha256').update(seed);
    for (const file of files) {
      hash.update(file).update('\0').update(readFileSync(join(destination, file))).update('\0');
    }
    return hash.digest('hex').slice(0, 20);
  }

  const url = path => path.split('/').map(encodeURIComponent).join('/');
  const release = {
    revision: digest([shellFile, ...assets], worker),
    artRevision: digest(art),
    musicRevision: digest(tracks),
    shell: url(shellFile),
    assets: assets.map(url),
    art: art.map(url),
    music: tracks.map(url)
  };
  writeFileSync(join(destination, 'service-worker.js'), `const release = ${JSON.stringify(release)};\n${worker}`);
}

mkdirSync(destination, { recursive: true });
const source = read('index.html');
const build = web ? buildWeb(source) : { html: buildStandalone(source) };
const tracks = embedMusic ? [] : copyMusic();
writeFileSync(output, build.html);
if (web) writeOfflineRelease(build.bundles, tracks);
console.log(output);
