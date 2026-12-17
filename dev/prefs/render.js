imports.gi.versions.Gtk = '4.0';
imports.gi.versions.Adw = '1';
const {Adw, Gio, GLib, Gtk} = imports.gi;

// Abre buildPrefsWidget() do jeito que o GNOME 42 abre (ExtensionPrefsDialog:
// Adw.PreferencesWindow > PreferencesPage > PreferencesGroup > widget), salva
// PNGs e avisa se houver rolagem aninhada. Chamado por dev/prefs.sh.
// uso: gjs render.js <repo> <stub> <saída> <tema> <largura> <altura> [hop]
const [repo, stub, out, theme, width, height, hop] = ARGV;
imports.searchPath.unshift(stub);
imports.searchPath.unshift(repo);
const Prefs = imports.prefs;
const EU = imports.misc.extensionUtils;

function walk(w, fn) {
    fn(w);
    for (let c = w.get_first_child(); c; c = c.get_next_sibling())
        walk(c, fn);
}

const app = new Adw.Application({application_id: 'dev.ggc.PrefsRender', flags: Gio.ApplicationFlags.NON_UNIQUE});
app.connect('activate', () => {
    Adw.StyleManager.get_default().color_scheme = Adw.ColorScheme.FORCE_DARK;
    Gtk.Settings.get_default().gtk_icon_theme_name = 'Pop';
    EU.getSettings().set_string('theme', theme);

    const win = new Adw.PreferencesWindow({
        application: app, title: 'GNOME GUI Control', search_enabled: false,
        default_width: +width, default_height: +height,
    });
    const widget = Prefs.buildPrefsWidget();
    const page = new Adw.PreferencesPage();
    const group = new Adw.PreferencesGroup();
    group.add(widget);
    page.add(group);
    win.add(page);
    win.present();

    const shot = suffix => {
        const snap = new Gtk.Snapshot();
        new Gtk.WidgetPaintable({widget: win}).snapshot(snap, win.get_width(), win.get_height());
        const file = `${out}${suffix}.png`;
        win.get_renderer().render_texture(snap.to_node(), null).save_to_png(file);
        print(`salvo ${file} ${win.get_width()}x${win.get_height()}`);
    };

    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1500, () => {
        const a = page.get_first_child().get_vadjustment
            ? page.get_first_child().get_vadjustment() : null;
        let nested = 0;
        walk(widget, w => {
            if (w instanceof Gtk.ScrolledWindow && w.get_height() > 0)
                nested++;
        });
        if (a)
            print(`página: altura ${a.get_page_size()}, conteúdo ${a.get_upper()}, rola=${a.get_upper() > a.get_page_size() + 1}`);
        print(nested ? `AVISO: ${nested} rolagem(ns) aninhada(s) dentro do widget` : 'sem rolagem aninhada');
        let sw = false;
        walk(widget, w => {
            if (w instanceof Gtk.Label && w.get_label() === 'Aplicar tema ao sistema')
                sw = true;
        });
        print(`opção "Aplicar tema ao sistema": ${sw ? 'visível' : 'ausente'}`);
        shot('');
        if (!hop) {
            app.quit();
            return GLib.SOURCE_REMOVE;
        }
        let button = null;
        walk(widget, w => {
            if (w instanceof Gtk.Button && w.get_label() === 'Testar animação')
                button = w;
        });
        button.emit('clicked');
        const times = [90, 180, 320, 1200];
        let i = 0;
        const next = () => GLib.timeout_add(GLib.PRIORITY_DEFAULT, times[i] - (i ? times[i - 1] : 0), () => {
            shot(`-hop${times[i]}`);
            if (++i < times.length)
                next();
            else
                app.quit();
            return GLib.SOURCE_REMOVE;
        });
        next();
        return GLib.SOURCE_REMOVE;
    });
});
app.run([]);
