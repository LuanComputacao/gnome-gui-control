// Substitui misc/extensionUtils do GNOME Shell fora do Shell (dev/prefs.sh):
// as configurações vêm do schema compilado em GGC_SCHEMA_DIR, e o backend de
// memória (GSETTINGS_BACKEND=memory) impede gravar no dconf do usuário.
const {Gio, GLib} = imports.gi;
var getCurrentExtension = () => ({imports});
var getSettings = () => {
    const src = Gio.SettingsSchemaSource.new_from_directory(
        GLib.getenv('GGC_SCHEMA_DIR'), Gio.SettingsSchemaSource.get_default(), false);
    return new Gio.Settings({settings_schema: src.lookup('org.gnome.shell.extensions.gnome-gui-control', true)});
};
