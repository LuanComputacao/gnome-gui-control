
// Harness de dev/nested.sh: abre a paleta sobre um fundo fixo e captura um tema
// por vez. GGC_THEMES=id1,id2 limita os temas (padrão: todos os de themes.js).
// O tema muda só em memória: nada é gravado no dconf do usuário.
function _testHarness() {
    const e = _extension;
    const ids = (GLib.getenv('GGC_THEMES') || Themes.THEMES.map(t => t.id).join(',')).split(',');
    const cover = new St.Widget({x: 0, y: 0, width: global.stage.width, height: global.stage.height});
    const setBg = id => cover.set_style(
        `background-image: url("file://${GLib.getenv('GGC_WORK')}/bg-${Themes.getTheme(id).mode}.png");`);
    let themeId = ids[0];
    const realGet = e._settings.get_string.bind(e._settings);
    e._settings.get_string = key => (key === 'theme' ? themeId : realGet(key));

    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 4000, () => {
        Main.layoutManager.uiGroup.add_child(cover);
        setBg(themeId);
        e.open();
        // A primeira busca com exatamente 4 resultados enche o painel sem rolar.
        const count = q => e._commands.filter(c => Commands.scoreEntry(c, q) !== null).length;
        const candidates = ['ir para workspace', 'workspace acima', 'mover janela para workspace',
            'janela', 'tela', 'monitor', 'maximizar', 'workspace'];
        const query = candidates.find(q => count(q) === 4) || 'workspace';
        log(`GGC-QUERY "${query}"`);
        e._entry.set_text(query);
        let i = 0;
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 2500, () => {
            const id = ids[i];
            themeId = id;
            setBg(id);
            e._applyThemeAndGlass(false);
            GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1200, () => {
                const [x, y] = e._panel.get_transformed_position();
                const [w, h] = e._panel.get_size();
                log(`GGC-PANEL ${id} ${Math.round(x)} ${Math.round(y)} ${Math.round(w)} ${Math.round(h)}`);
                log(`GGC-SHOT ${id}`);
                return GLib.SOURCE_REMOVE;
            });
            if (++i < ids.length)
                return GLib.SOURCE_CONTINUE;
            GLib.timeout_add(GLib.PRIORITY_DEFAULT, 3000, () => {
                log('GGC-DONE');
                return GLib.SOURCE_REMOVE;
            });
            return GLib.SOURCE_REMOVE;
        });
        return GLib.SOURCE_REMOVE;
    });
}
