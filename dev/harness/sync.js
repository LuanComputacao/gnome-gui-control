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
        // enable(): opção ligada e variantes divergentes (feito no dconf isolado).
        e._settings.set_boolean('apply-to-system', true);
        for (const id of ['macos-graphite-dark', 'mocha', 'latte']) {
            e._settings.set_string('theme', id);
            if (glass.get_string('variant') !== id)
                fails.push(`tema ${id}: variant=${glass.get_string('variant')}`);
        }
        // opção desligada: não mexe.
        e._settings.set_boolean('apply-to-system', false);
        e._settings.set_string('theme', 'mocha');
        if (glass.get_string('variant') !== 'latte')
            fails.push(`com a opção desligada a variant mudou para ${glass.get_string('variant')}`);
        // enable() com divergência: sincroniza.
        e._settings.set_boolean('apply-to-system', true);
        e.disable();
        e.enable();
        if (glass.get_string('variant') !== 'mocha')
            fails.push(`enable() não sincronizou: variant=${glass.get_string('variant')}`);
        log(fails.length ? `GGC-CHECK FALHOU: ${fails.join('; ')}` : 'GGC-CHECK ok');
        log('GGC-DONE');
        return GLib.SOURCE_REMOVE;
    });
}
