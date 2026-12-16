/* exported init, enable, disable */

const {Clutter, GLib, Graphene, Meta, Shell, St} = imports.gi;
const Main = imports.ui.main;
const ExtensionUtils = imports.misc.extensionUtils;
const Me = ExtensionUtils.getCurrentExtension();
const Themes = Me.imports.themes;
const Commands = Me.imports.commands;

const KEYBINDING_NAME = 'toggle-shortcut';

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
        this._countLabel = null;
        this._blurEffect = null;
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

        for (const key of ['theme', 'enable-blur', 'blur-sigma', 'glass-opacity', 'enable-animations']) {
            const id = this._settings.connect(`changed::${key}`, () => {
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
        this._populate('');

        const animate = this._animationsEnabled();
        if (animate) {
            this._backdrop.opacity = 0;
            this._panel.opacity = 0;
            this._panel.translation_y = 16;
            if (this._specularRim)
                this._specularRim.opacity = 0;
        }

        Main.layoutManager.addTopChrome(this._backdrop);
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
        if (this._backdrop) {
            this._backdrop.remove_all_transitions();
            if (this._panel)
                this._panel.remove_all_transitions();
            if (this._specularRim)
                this._specularRim.remove_all_transitions();
            Main.layoutManager.removeChrome(this._backdrop);
            this._backdrop.destroy();
            this._backdrop = null;
        }
        this._panel = null;
        this._specularRim = null;
        this._entry = null;
        this._scroll = null;
        this._listBox = null;
        this._countLabel = null;
        this._blurEffect = null;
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

        this._specularRim = new St.Widget({
            style_class: 'cp-specular-rim',
            x_expand: true,
            pivot_point: new Graphene.Point({x: 0.5, y: 0.5}),
        });
        this._panel.add_child(this._specularRim);

        const searchBox = new St.BoxLayout({
            style_class: 'cp-search-box',
            x_expand: true,
        });
        this._entry = new St.Entry({
            style_class: 'cp-search-entry',
            hint_text: 'Digite um comando, atalho ou tema (ex: workspace, janela, catppuccin)...',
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
        this._scroll.add_actor(this._listBox);
        this._panel.add_child(this._scroll);

        const footer = new St.BoxLayout({
            style_class: 'cp-footer',
            x_expand: true,
        });
        const hintLabel = new St.Label({
            style_class: 'cp-footer-label',
            text: '↑↓ Navegar   •   Enter Executar   •   Esc Fechar',
            x_expand: true,
        });
        this._countLabel = new St.Label({
            style_class: 'cp-footer-label',
            text: '',
        });
        footer.add_child(hintLabel);
        footer.add_child(this._countLabel);
        this._panel.add_child(footer);

        this._backdrop.add_child(this._panel);
    }

    _centerPanel() {
        if (!this._backdrop || !this._panel)
            return;
        const [, natW] = this._panel.get_preferred_width(-1);
        const [, natH] = this._panel.get_preferred_height(natW);
        const w = Math.max(natW, 700);
        const h = Math.max(natH, 500);
        this._panel.set_position(
            Math.floor((this._backdrop.width - w) / 2),
            Math.floor((this._backdrop.height - h) / 2)
        );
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
        this._panel.set_style(
            `background-gradient-direction: vertical; ` +
            `background-gradient-start: ${grad.start}; ` +
            `background-gradient-end: ${grad.end};`
        );

        const enableBlur = this._settings.get_boolean('enable-blur');
        const sigma = this._settings.get_int('blur-sigma');

        if (enableBlur && typeof Shell.BlurEffect !== 'undefined') {
            if (!this._blurEffect) {
                this._blurEffect = new Shell.BlurEffect({
                    mode: Shell.BlurMode.BACKGROUND,
                    brightness: 1.0,
                    sigma,
                });
                this._panel.add_effect(this._blurEffect);
            } else {
                this._blurEffect.sigma = sigma;
            }
        } else if (this._blurEffect) {
            this._panel.remove_effect(this._blurEffect);
            this._blurEffect = null;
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
        this._listBox.destroy_all_children();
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

            const badge = new St.Label({
                style_class: 'cp-badge',
                text: cmd.category,
                y_align: Clutter.ActorAlign.CENTER,
            });
            const title = new St.Label({
                style_class: 'cp-title',
                text: cmd.title,
                x_expand: true,
                y_align: Clutter.ActorAlign.CENTER,
            });

            row.add_child(badge);
            row.add_child(title);

            if (cmd.keys && cmd.keys.length > 0) {
                const keysBox = new St.BoxLayout({
                    style: 'spacing: 4px;',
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

        const total = this._filtered.length;
        this._countLabel.set_text(total === 1 ? '1 comando' : `${total} comandos`);
        this._selectIndex(0, false);
    }

    _selectIndex(index, animatePulse = true) {
        if (this._rows.length === 0) {
            this._selectedIndex = -1;
            return;
        }
        const total = this._rows.length;
        const nextIdx = ((index % total) + total) % total;
        const changed = nextIdx !== this._selectedIndex;
        this._selectedIndex = nextIdx;

        for (let i = 0; i < total; i++) {
            if (i === this._selectedIndex)
                this._rows[i].add_style_class_name('cp-row-selected');
            else
                this._rows[i].remove_style_class_name('cp-row-selected');
        }

        const target = this._rows[this._selectedIndex];

        const vadj = this._scroll.get_vscroll_bar().get_adjustment();
        const box = target.get_allocation_box();
        const page = vadj.page_size;
        if (box.y1 < vadj.value)
            vadj.value = box.y1;
        else if (box.y2 > vadj.value + page)
            vadj.value = box.y2 - page;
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
