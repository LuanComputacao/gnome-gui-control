// Harness de dev/nested.sh (use GGC_GLASS=1): com as duas extensões no layout real, troca o
// tema da paleta e confere que a "variant" da glass-theme acompanha. Resultado em GGC-CHECK.
function _testHarness() {
    const e = _extension;
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 5000, () => {
        const schemaDir = Main.extensionManager.lookup('glass-theme@luancomputacao')?.dir.get_child('schemas');
        if (!schemaDir) {
            log('GGC-CHECK FALHOU: glass-theme não carregada');
            log('GGC-DONE');
            return GLib.SOURCE_REMOVE;
        }
        const src = Gio.SettingsSchemaSource.new_from_directory(schemaDir.get_path(), Gio.SettingsSchemaSource.get_default(), false);
        const glass = new Gio.Settings({settings_schema: src.lookup('org.gnome.shell.extensions.glass-theme', false)});
        const fails = [];
        const S = e._settings;  // o disable() zera e._settings
        const variant = () => glass.get_string('variant');
        // ligar a opção grava a variante do tema atual (a opção começa desligada).
        S.set_boolean('apply-to-system', false);
        S.set_string('theme', 'mocha');
        glass.set_string('variant', 'latte');
        S.set_boolean('apply-to-system', true);
        if (variant() !== 'mocha')
            fails.push(`ligar a opção: variant=${variant()}`);
        // trocar o tema com a opção ligada grava.
        for (const id of ['macos-graphite-dark', 'latte']) {
            S.set_string('theme', id);
            if (variant() !== id)
                fails.push(`tema ${id}: variant=${variant()}`);
        }
        // opção desligada: não mexe.
        S.set_boolean('apply-to-system', false);
        S.set_string('theme', 'mocha');
        if (variant() !== 'latte')
            fails.push(`com a opção desligada a variant mudou para ${variant()}`);
        // enable() com divergência e opção ligada NÃO grava (o CLI manda).
        S.set_boolean('apply-to-system', true);
        glass.set_string('variant', 'frappe');
        e.disable();
        e.enable();
        if (variant() !== 'frappe')
            fails.push(`enable() gravou a variant: ${variant()}`);
        // o sinal religado no enable() continua funcionando; o disable() o desconecta.
        S.set_string('theme', 'latte');
        if (variant() !== 'latte')
            fails.push(`após enable(), trocar o tema não gravou: variant=${variant()}`);
        e.disable();
        S.set_string('theme', 'mocha');
        if (variant() !== 'latte')
            fails.push(`após disable() o sinal ainda grava: variant=${variant()}`);
        e.enable();
        log(fails.length ? `GGC-CHECK FALHOU: ${fails.join('; ')}` : 'GGC-CHECK ok');
        log('GGC-DONE');
        return GLib.SOURCE_REMOVE;
    });
}
