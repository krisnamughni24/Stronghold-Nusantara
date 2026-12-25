// Writes the game's built-in models as a glTF binary for Blender.
// Usage: node tools/models/export_library.js out.glb [src-dir]
const fs = require('fs'), path = require('path'), vm = require('vm');
const [out = 'library.glb', dir = path.join(__dirname, '..', '..', 'src')] = process.argv.slice(2);
const files = ['core.js', 'world.js', 'village.js', 'nature.js', 'army.js', 'rivals.js', 'campaign.js', 'session.js', 'naval.js', 'models.js', 'library.js'];
const code = files.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/^if \(typeof module.*\n/gm, '');
const sandbox = { console, TextEncoder, TextDecoder, Math, JSON };
vm.createContext(sandbox);
vm.runInContext(code + '\n;globalThis.ModelLibrary = ModelLibrary;', sandbox);
const lib = sandbox.ModelLibrary, list = lib.catalogue();
fs.writeFileSync(out, Buffer.from(lib.exportBuiltIn()));
const groups = {};
for (const e of list) groups[e.group] = (groups[e.group] || 0) + 1;
console.log(`${list.length} models -> ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
console.log(Object.entries(groups).map(([g, n]) => `${g}: ${n}`).join(', '));
fs.writeFileSync(out.replace(/\.glb$/, '.json'), JSON.stringify(list.map(({ key, group, label }) => ({ key, group, label })), null, 1));
