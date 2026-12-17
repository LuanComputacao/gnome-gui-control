
// Harness de dev/nested.sh: listras pretas e brancas atrás da paleta (no
// window_group, onde ficam as janelas reais) para enxergar se o desfoque vaza
// em quina quadrada fora dos cantos arredondados. Amplie os cantos da captura.
function _testHarness() {
    const e = _extension;
    for (let i = 0; i * 8 < global.stage.width; i++) {
        global.window_group.add_child(new St.Widget({
            style: `background-color: ${i % 2 ? '#ffffff' : '#000000'};`,
            x: i * 8, y: 0, width: 8, height: global.stage.height,
        }));
    }
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 4000, () => {
        e.open();
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1500, () => {
            const [x, y] = e._panel.get_transformed_position();
            const [w, h] = e._panel.get_size();
            log(`GGC-PANEL corner ${Math.round(x)} ${Math.round(y)} ${Math.round(w)} ${Math.round(h)}`);
            log('GGC-SHOT corner');
            GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1500, () => {
                log('GGC-DONE');
                return GLib.SOURCE_REMOVE;
            });
            return GLib.SOURCE_REMOVE;
        });
        return GLib.SOURCE_REMOVE;
    });
}
