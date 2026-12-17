
// Harness de dev/nested.sh: navega por todas as linhas mais rápido que a animação
// (150 ms < LIQUID_MS) até voltar à primeira e confere dois bugs que já existiram:
// linhas alargando (a pílula realimentava a largura da lista) e a primeira linha
// cortada no topo (padding/rolagem). Resultado na linha GGC-CHECK.
function _testHarness() {
    const e = _extension;
    const off = (a, b) => Math.abs(a - b) > 0.5;
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 4000, () => {
        e.open();
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1500, () => {
            const total = e._rows.length;
            const width0 = e._rows[0].width;
            let n = 0;
            GLib.timeout_add(GLib.PRIORITY_DEFAULT, 150, () => {
                e._selectIndex(e._selectedIndex + 1, true);
                if (++n < total)
                    return GLib.SOURCE_CONTINUE;
                GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1500, () => {
                    const vadj = e._scroll.get_vscroll_bar().get_adjustment();
                    const r = e._rows[0].get_allocation_box();
                    const a = e._selectionAnchor.get_allocation_box();
                    const s = e._selection;
                    const fails = [];
                    if (e._selectedIndex !== 0)
                        fails.push(`índice ${e._selectedIndex}, esperado 0`);
                    if (vadj.value !== 0)
                        fails.push(`rolagem ${vadj.value}, esperado 0`);
                    const widest = Math.max(...e._rows.map(row => row.width));
                    if (off(widest, width0))
                        fails.push(`linhas alargaram de ${width0} para ${widest}`);
                    if (off(s.x, r.x1 - a.x1) || off(s.y, r.y1 - a.y1) ||
                        off(s.width, r.x2 - r.x1) || off(s.height, r.y2 - r.y1))
                        fails.push(`pílula em ${s.x},${s.y} ${s.width}x${s.height}, fora da linha 0`);
                    log(`GGC-CHECK ${fails.length ? `FALHOU: ${fails.join('; ')}` : 'ok'} (${total} linhas, largura ${width0})`);
                    log('GGC-SHOT cycle');
                    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1500, () => {
                        log('GGC-DONE');
                        return GLib.SOURCE_REMOVE;
                    });
                    return GLib.SOURCE_REMOVE;
                });
                return GLib.SOURCE_REMOVE;
            });
            return GLib.SOURCE_REMOVE;
        });
        return GLib.SOURCE_REMOVE;
    });
}
