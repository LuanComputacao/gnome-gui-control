// Confere se as cores dos temas da paleta batem com ../glass-theme/palettes.json.
// Uso: gjs -I . dev/palette-sync-check.js
imports.searchPath.unshift('.');
const {Gio, GLib} = imports.gi;
const Themes = imports.themes;

const file = Gio.File.new_for_path('../glass-theme/palettes.json');
if (!file.query_exists(null)) {
    print('glass-theme ausente, pulando');
    imports.system.exit(0);
}
const palettes = JSON.parse(new TextDecoder().decode(file.load_contents(null)[1]));
const list = Array.isArray(palettes) ? palettes : (palettes.variants || palettes);
const byId = Array.isArray(list) ? Object.fromEntries(list.map(p => [p.id, p])) : list;
const fields = ['mode', 'base', 'mantle', 'crust', 'text', 'subtext', 'accent', 'onAccent'];
const diffs = [];
for (const t of Themes.THEMES) {
    const p = byId[t.id];
    if (!p) { diffs.push(`${t.id}: ausente em palettes.json`); continue; }
    for (const f of fields)
        if (String(p[f]).toLowerCase() !== String(t[f]).toLowerCase())
            diffs.push(`${t.id}.${f}: paleta=${t[f]} glass-theme=${p[f]}`);
}
if (diffs.length) {
    print(diffs.join('\n'));
    imports.system.exit(1);
}
print('cores em sincronia');
