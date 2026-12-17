/* exported init, enable, disable */

const {Clutter, Gio, GLib, GObject, Graphene, Meta, Shell, St} = imports.gi;
const Main = imports.ui.main;
const ExtensionUtils = imports.misc.extensionUtils;
const Me = ExtensionUtils.getCurrentExtension();
const Themes = Me.imports.themes;
const Commands = Me.imports.commands;
const Liquid = Me.imports.liquid;

const KEYBINDING_NAME = 'toggle-shortcut';
const GLASS_UUID = 'glass-theme@luancomputacao';
const GLASS_SCHEMA = 'org.gnome.shell.extensions.glass-theme';

const CATEGORY_ICONS = {
    Workspaces: 'view-dual-symbolic',
    Janelas: 'focus-windows-symbolic',
    Monitores: 'video-display-symbolic',
    Sistema: 'emblem-system-symbolic',
    Tiling: 'view-grid-symbolic',
    Tema: 'applications-graphics-symbolic',
};

// Rounded-rect alpha mask. Shell.BlurEffect has no corner radius on GNOME 42-44,
// so the blurred glass is masked here instead of leaking square corners.
const RoundedMaskEffect = GObject.registerClass(
class RoundedMaskEffect extends Shell.GLSLEffect {
    vfunc_build_pipeline() {
        this.add_glsl_snippet(Shell.SnippetHook.FRAGMENT,
            'uniform vec3 shape;\n', // width, height, radius in px
            'vec2 p = cogl_tex_coord_in[0].xy * shape.xy;\n' +
            'vec2 q = abs(p - shape.xy * 0.5) - (shape.xy * 0.5 - shape.z);\n' +
            'float d = length(max(q, 0.0)) - shape.z;\n' +
            'cogl_color_out *= clamp(0.5 - d, 0.0, 1.0);\n',
            false);
    }

    setShape(width, height, radius) {
        this.set_uniform_float(this.get_uniform_location('shape'), 3, [width, height, radius]);
    }
});

class CommandPaletteExtension {
    constructor() {
        this._settings = null;
        this._settingsSignals = [];
        this._backdrop = null;
        this._panel = null;
        this._specularRim = null;
        this._entry = null;
        this._scroll = null;
        this._listBox = null;
        this._selectionAnchor = null;
        this._selection = null;
        this._liquid = null;
        this._blurEffect = null;
        this._glass = null;
        this._glassClone = null;
        this._glassTint = null;
        this._glassMask = null;
        this._modalGrab = null;
        this._openAnimIdleId = 0;
        this._isOpen = false;
        this._isClosing = false;
        this._commands = [];
        this._filtered = [];
        this._rows = [];
        this._selectedIndex = 0;
        this._currentThemeId = 'mocha';
    }

    enable() {
        this._settings = ExtensionUtils.getSettings();

        Main.wm.addKeybinding(
            KEYBINDING_NAME,
            this._settings,
            Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
            () => this.toggle()
        );

        // No sync here: a `glass-theme apply` from the terminal must survive an unlock/re-enable.
        for (const key of ['theme', 'apply-to-system', 'enable-blur', 'blur-sigma', 'glass-opacity', 'enable-animations']) {
            const id = this._settings.connect(`changed::${key}`, () => {
                if (key === 'theme' || key === 'apply-to-system')
                    this._syncSystemTheme();
                if (this._isOpen && !this._isClosing)
                    this._applyThemeAndGlass(key === 'theme');
            });
            this._settingsSignals.push(id);
        }
    }

    disable() {
        this._destroyImmediate();
        Main.wm.removeKeybinding(KEYBINDING_NAME);

        if (this._settings) {
            for (const id of this._settingsSignals)
                this._settings.disconnect(id);
            this._settingsSignals = [];
            this._settings = null;
        }
    }

    toggle() {
        if (this._isOpen && !this._isClosing)
            this.close();
        else if (!this._isOpen)
            this.open();
    }

    _animationsEnabled() {
        return this._settings ? this._settings.get_boolean('enable-animations') : true;
    }

    open() {
        if (this._isOpen)
            return;

        this._isClosing = false;
        this._commands = Commands.loadCommands(this._settings);
        this._buildUI();
        this._applyThemeAndGlass(false);

        const animate = this._animationsEnabled();
        if (animate) {
            this._backdrop.opacity = 0;
            this._panel.opacity = 0;
            this._panel.translation_y = 16;
            if (this._specularRim)
                this._specularRim.opacity = 0;
        }

        // On the stage above uiGroup (not top chrome), so the glass can clone
        // uiGroup (windows, top bar, dock) without cloning itself.
        global.stage.add_child(this._backdrop);
        this._populate(''); // rows only have geometry once on stage
        this._centerPanel();

        this._modalGrab = Main.pushModal(this._backdrop, {
            actionMode: Shell.ActionMode.SYSTEM_MODAL,
        });
        this._isOpen = true;
        this._entry.grab_key_focus();

        if (animate) {
            this._openAnimIdleId = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                this._openAnimIdleId = 0;
                if (!this._isOpen || this._isClosing || !this._backdrop || !this._panel)
                    return GLib.SOURCE_REMOVE;

                this._backdrop.ease({
                    opacity: 255,
                    duration: 180,
                    mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                });

                this._panel.ease({
                    opacity: 255,
                    translation_y: 0,
                    duration: 240,
                    mode: Clutter.AnimationMode.EASE_OUT_EXPO,
                });

                if (this._specularRim) {
                    this._specularRim.ease({
                        opacity: 255,
                        duration: 300,
                        mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                    });
                }

                return GLib.SOURCE_REMOVE;
            });
        }
    }

    close() {
        if (!this._isOpen || this._isClosing)
            return;

        if (this._openAnimIdleId) {
            GLib.source_remove(this._openAnimIdleId);
            this._openAnimIdleId = 0;
        }

        if (!this._animationsEnabled() || !this._backdrop || !this._panel) {
            this._destroyImmediate();
            return;
        }

        this._isClosing = true;
        if (this._modalGrab) {
            Main.popModal(this._modalGrab);
            this._modalGrab = null;
        }

        this._backdrop.ease({
            opacity: 0,
            duration: 140,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });

        this._panel.ease({
            opacity: 0,
            translation_y: 10,
            duration: 140,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            onComplete: () => this._destroyImmediate(),
        });
    }

    _destroyImmediate() {
        this._isOpen = false;
        this._isClosing = false;

        if (this._openAnimIdleId) {
            GLib.source_remove(this._openAnimIdleId);
            this._openAnimIdleId = 0;
        }
        if (this._modalGrab) {
            Main.popModal(this._modalGrab);
            this._modalGrab = null;
        }
        if (this._liquid) {
            this._liquid.stop();
            this._liquid = null;
        }
        if (this._backdrop) {
            this._backdrop.remove_all_transitions();
            if (this._panel)
                this._panel.remove_all_transitions();
            if (this._specularRim)
                this._specularRim.remove_all_transitions();
            this._backdrop.destroy();
            this._backdrop = null;
        }
        this._panel = null;
        this._specularRim = null;
        this._entry = null;
        this._scroll = null;
        this._listBox = null;
        this._selectionAnchor = null;
        this._selection = null;
        this._blurEffect = null;
        this._glass = null;
        this._glassClone = null;
        this._glassTint = null;
        this._glassMask = null;
        this._rows = [];
        this._filtered = [];
    }

    _buildUI() {
        const monitor = Main.layoutManager.currentMonitor || Main.layoutManager.primaryMonitor;

        this._backdrop = new St.Widget({
            style_class: 'cp-backdrop',
            reactive: true,
            can_focus: true,
            x: monitor.x,
            y: monitor.y,
            width: monitor.width,
            height: monitor.height,
        });

        this._backdrop.connect('button-press-event', (_actor, event) => {
            const [x, y] = event.get_coords();
            if (this._panel) {
                const [px, py] = this._panel.get_transformed_position();
                const [pw, ph] = this._panel.get_size();
                if (x < px || x > px + pw || y < py || y > py + ph) {
                    this.close();
                    return Clutter.EVENT_STOP;
                }
            }
            return Clutter.EVENT_PROPAGATE;
        });

        this._backdrop.connect('key-press-event', (_actor, event) => this._onKeyPress(event));

        this._panel = new St.BoxLayout({
            style_class: 'cp-panel',
            vertical: true,
            reactive: true,
            pivot_point: new Graphene.Point({x: 0.5, y: 0.5}),
        });

        // Glass layers, painted under the panel content and sized to the panel.
        // The blur reads a live clone of everything behind (ACTOR mode) rather
        // than the framebuffer (BACKGROUND mode), because only then can it be
        // masked round.
        const glassAnchor = new Clutter.Actor({width: 0, height: 0});
        this._glass = new Clutter.Actor({clip_to_allocation: true});
        // uiGroup, not window_group: a Clone scales its source to its own size,
        // and window_group is allocated 0x0, so its clone paints nothing.
        this._glassClone = new Clutter.Clone({source: Main.layoutManager.uiGroup});
        this._glass.add_child(this._glassClone);
        this._glassMask = new RoundedMaskEffect();
        this._glass.add_effect(this._glassMask); // added before the blur, so it runs after it
        this._glass.connect('notify::allocation', () => {
            const radius = this._glassTint.get_theme_node().get_border_radius(St.Corner.TOPLEFT);
            this._glassMask.setShape(this._glass.width, this._glass.height, radius);
        });
        this._glassTint = new St.Widget({style_class: 'cp-glass'});
        for (const layer of [this._glass, this._glassTint]) {
            layer.add_constraint(new Clutter.BindConstraint({
                source: this._panel,
                coordinate: Clutter.BindCoordinate.SIZE,
            }));
            glassAnchor.add_child(layer);
        }
        this._panel.add_child(glassAnchor);

        // Specular rim: brightest at top center, fading toward the corners.
        this._specularRim = new St.BoxLayout({
            style_class: 'cp-specular-rim',
            x_expand: true,
        });
        this._specularRim.add_child(new St.Widget({style_class: 'cp-rim-left', x_expand: true}));
        this._specularRim.add_child(new St.Widget({style_class: 'cp-rim-right', x_expand: true}));
        this._panel.add_child(this._specularRim);

        const searchBox = new St.BoxLayout({
            style_class: 'cp-search-box',
            x_expand: true,
        });
        this._entry = new St.Entry({
            style_class: 'cp-search-entry',
            hint_text: 'Buscar comandos, atalhos ou temas…',
            primary_icon: new St.Icon({
                style_class: 'cp-search-icon',
                icon_name: 'edit-find-symbolic',
            }),
            can_focus: true,
            x_expand: true,
        });
        this._entry.clutter_text.connect('text-changed', () => {
            this._populate(this._entry.get_text());
        });
        this._entry.clutter_text.connect('activate', () => {
            this._activateSelected();
        });
        searchBox.add_child(this._entry);
        this._panel.add_child(searchBox);

        this._scroll = new St.ScrollView({
            style_class: 'cp-scroll',
            x_expand: true,
            y_expand: true,
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
        });
        this._listBox = new St.BoxLayout({
            style_class: 'cp-list',
            vertical: true,
            x_expand: true,
        });
        // Zero-size anchor outside the row flow: the liquid pill lives here,
        // is painted under the rows and scrolls/clips together with them.
        // Fixed 0x0 so the pill's animated size never feeds back into the list
        // width (that widened the rows a bit more on every fast keypress).
        this._selectionAnchor = new Clutter.Actor({width: 0, height: 0});
        this._selection = new St.Widget({style_class: 'cp-selection', visible: false});
        this._selectionAnchor.add_child(this._selection);
        this._listBox.add_child(this._selectionAnchor);

        this._scroll.add_actor(this._listBox);
        this._panel.add_child(this._scroll);

        this._backdrop.add_child(this._panel);
    }

    _centerPanel() {
        if (!this._backdrop || !this._panel)
            return;
        const [, natW] = this._panel.get_preferred_width(-1);
        const [, natH] = this._panel.get_preferred_height(natW);
        const w = natW;
        const h = Math.max(natH, 500);
        const x = Math.floor((this._backdrop.width - w) / 2);
        const y = Math.floor((this._backdrop.height - h) / 2);
        this._panel.set_position(x, y);
        // Line the cloned windows up with what is really behind the panel.
        this._glassClone.set_position(-(this._backdrop.x + x), -(this._backdrop.y + y));
    }

    _syncSystemTheme() {
        if (!this._settings.get_boolean('apply-to-system'))
            return;
        // Extension schemas are not in the default source: read the one in the extension folder.
        const dir = Main.extensionManager.lookup(GLASS_UUID)?.dir.get_child('schemas');
        if (!dir || !dir.query_exists(null))
            return;
        const source = Gio.SettingsSchemaSource.new_from_directory(
            dir.get_path(), Gio.SettingsSchemaSource.get_default(), false);
        const schema = source.lookup(GLASS_SCHEMA, false);
        if (!schema)
            return;
        const glass = new Gio.Settings({settings_schema: schema});
        const theme = this._settings.get_string('theme');
        if (glass.get_string('variant') !== theme)
            glass.set_string('variant', theme);
    }

    _applyThemeAndGlass(swellOnChange) {
        if (!this._panel || !this._settings)
            return;

        for (const t of Themes.THEMES)
            this._panel.remove_style_class_name(`cp-theme-${t.id}`);

        const themeId = this._settings.get_string('theme');
        const theme = Themes.getTheme(themeId);
        this._currentThemeId = theme.id;
        this._panel.add_style_class_name(`cp-theme-${theme.id}`);

        const opacityPct = this._settings.get_int('glass-opacity');
        const alpha = Math.max(0.20, Math.min(0.95, opacityPct / 100));
        const grad = Themes.glassGradient(theme, alpha);
        this._glassTint.set_style(
            `background-gradient-direction: vertical; ` +
            `background-gradient-start: ${grad.start}; ` +
            `background-gradient-end: ${grad.end};`
        );

        const enableBlur = this._settings.get_boolean('enable-blur');
        const sigma = this._settings.get_int('blur-sigma');

        if (enableBlur && typeof Shell.BlurEffect !== 'undefined') {
            if (!this._blurEffect) {
                this._blurEffect = new Shell.BlurEffect({
                    mode: Shell.BlurMode.ACTOR,
                    brightness: 1.0,
                    sigma,
                });
                this._glass.add_effect(this._blurEffect);
            } else {
                this._blurEffect.sigma = sigma;
            }
            this._glass.show();
        } else {
            if (this._blurEffect) {
                this._glass.remove_effect(this._blurEffect);
                this._blurEffect = null;
            }
            this._glass.hide();
        }

        if (swellOnChange && this._animationsEnabled() && this._specularRim) {
            this._specularRim.opacity = 60;
            this._specularRim.ease({
                opacity: 255,
                duration: 240,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            });
        }
    }

    _populate(query) {
        for (const row of this._rows)
            row.destroy();
        this._rows = [];

        const scored = [];
        for (let i = 0; i < this._commands.length; i++) {
            const sc = Commands.scoreEntry(this._commands[i], query);
            if (sc !== null)
                scored.push([sc, i, this._commands[i]]);
        }

        scored.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
        this._filtered = scored.map(item => item[2]);

        for (let i = 0; i < this._filtered.length; i++) {
            const cmd = this._filtered[i];
            const row = new St.BoxLayout({
                style_class: 'cp-row',
                reactive: true,
                x_expand: true,
                pivot_point: new Graphene.Point({x: 0.5, y: 0.5}),
            });

            const icon = new St.Icon({
                style_class: 'cp-icon',
                icon_name: CATEGORY_ICONS[cmd.category] || 'view-grid-symbolic',
                fallback_icon_name: 'view-grid-symbolic',
                y_align: Clutter.ActorAlign.CENTER,
            });
            const title = new St.Label({
                style_class: 'cp-title',
                text: cmd.title,
                x_expand: true,
                y_align: Clutter.ActorAlign.CENTER,
            });

            row.add_child(icon);
            row.add_child(title);

            if (cmd.keys && cmd.keys.length > 0) {
                const keysBox = new St.BoxLayout({
                    style: 'spacing: 6px;',
                    y_align: Clutter.ActorAlign.CENTER,
                });
                for (const keyLabel of cmd.keys) {
                    keysBox.add_child(new St.Label({
                        style_class: 'cp-keycap',
                        text: keyLabel,
                    }));
                }
                row.add_child(keysBox);
            }

            const idx = i;
            row.connect('button-press-event', () => {
                this._selectIndex(idx, false);
                this._activateSelected();
                return Clutter.EVENT_STOP;
            });

            this._listBox.add_child(row);
            this._rows.push(row);
        }

        this._selectIndex(0, true);
    }

    _selectIndex(index, animate = true) {
        const total = this._rows.length;
        this._selectedIndex = total ? ((index % total) + total) % total : -1;

        if (total) {
            const vadj = this._scroll.get_vscroll_bar().get_adjustment();
            const box = this._rows[this._selectedIndex].get_allocation_box();
            const page = vadj.page_size;
            if (box.y1 < vadj.value)
                vadj.value = this._selectedIndex === 0 ? 0 : box.y1;
            else if (box.y2 > vadj.value + page)
                vadj.value = box.y2 - page;
        }

        this._moveSelection(animate);
    }

    _markSelectedRow() {
        this._rows.forEach((row, i) => {
            if (i === this._selectedIndex)
                row.add_style_class_name('cp-row-selected');
            else
                row.remove_style_class_name('cp-row-selected');
        });
    }

    // Liquid Glass hop between rows (geometry in liquid.js).
    _moveSelection(animate) {
        const sel = this._selection;
        if (!sel)
            return;
        if (this._liquid) {
            this._liquid.stop();
            this._liquid = null;
        }

        const row = this._rows[this._selectedIndex];
        if (!row) {
            sel.hide();
            return;
        }

        // get_allocation_box() forces a relayout, so freshly built rows have real geometry.
        const box = row.get_allocation_box();
        const origin = this._selectionAnchor.get_allocation_box();
        const toX = box.x1 - origin.x1;
        const toW = box.x2 - box.x1;
        const toTop = box.y1 - origin.y1;
        const toH = box.y2 - box.y1;
        const from = {top: sel.y, height: sel.height};

        const settle = () => {
            sel.set_position(toX, toTop);
            sel.set_size(toW, toH);
            this._markSelectedRow();
        };

        if (!animate || !sel.visible || !this._animationsEnabled() || toH <= 0 ||
            (from.top === toTop && from.height === toH)) {
            settle();
            sel.show();
            return;
        }

        const to = {top: toTop, height: toH};
        let marked = false;
        const tl = new Clutter.Timeline({actor: sel, duration: Liquid.LIQUID_MS});
        tl.connect('new-frame', () => {
            const f = Liquid.liquidFrame(tl.get_progress(), from, to);
            const w = toW * f.widthScale;
            sel.set_position(toX + (toW - w) / 2, f.top);
            sel.set_size(w, f.height);
            // Swap text colors once the liquid has flowed halfway into the target.
            if (!marked && f.lead >= 0.5) {
                marked = true;
                this._markSelectedRow();
            }
        });
        tl.connect('completed', () => {
            this._liquid = null;
            settle();
        });
        this._liquid = tl;
        tl.start();
    }

    _activateSelected() {
        if (this._selectedIndex < 0 || this._selectedIndex >= this._filtered.length)
            return;
        const cmd = this._filtered[this._selectedIndex];
        const keepOpenForTheme = cmd.category === 'Tema';
        if (!keepOpenForTheme)
            this.close();
        try {
            cmd.action();
        } catch (e) {
            logError(e, `[gnome-gui-control] Command failed: ${cmd.title}`);
        }
    }

    _onKeyPress(event) {
        const symbol = event.get_key_symbol();
        const state = event.get_state();
        const ctrl = Boolean(state & Clutter.ModifierType.CONTROL_MASK);

        if (symbol === Clutter.KEY_Escape) {
            this.close();
            return Clutter.EVENT_STOP;
        }
        if (symbol === Clutter.KEY_Return || symbol === Clutter.KEY_KP_Enter) {
            this._activateSelected();
            return Clutter.EVENT_STOP;
        }
        if (symbol === Clutter.KEY_Down || symbol === Clutter.KEY_Tab || (ctrl && symbol === Clutter.KEY_n)) {
            this._selectIndex(this._selectedIndex + 1, true);
            return Clutter.EVENT_STOP;
        }
        if (symbol === Clutter.KEY_Up || (ctrl && symbol === Clutter.KEY_p)) {
            this._selectIndex(this._selectedIndex - 1, true);
            return Clutter.EVENT_STOP;
        }
        return Clutter.EVENT_PROPAGATE;
    }
}

let _extension = null;

function init() {
    _extension = new CommandPaletteExtension();
}

function enable() {
    if (_extension)
        _extension.enable();
}

function disable() {
    if (_extension)
        _extension.disable();
}
