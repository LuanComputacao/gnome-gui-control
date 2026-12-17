/* exported init, buildPrefsWidget */

const {Gdk, Gio, GLib, Gtk} = imports.gi;
const ExtensionUtils = imports.misc.extensionUtils;
const Me = ExtensionUtils.getCurrentExtension();
const Themes = Me.imports.themes;
const Liquid = Me.imports.liquid;

function init() {
}

// Extension schemas are not in the default source: look in the extension folders.
function _glassSchemaInstalled() {
    const uuid = 'glass-theme@luancomputacao';
    const dirs = [GLib.get_user_data_dir(), '/usr/share'].map(d => GLib.build_filenamev([d, 'gnome-shell', 'extensions', uuid, 'schemas']));
    return dirs.some(dir => GLib.file_test(dir, GLib.FileTest.IS_DIR) &&
        Gio.SettingsSchemaSource.new_from_directory(dir, Gio.SettingsSchemaSource.get_default(), false)
            .lookup('org.gnome.shell.extensions.glass-theme', false));
}

function _addRow(listBox, title, subtitle, controlWidget) {
    const row = new Gtk.ListBoxRow({activatable: false, selectable: false});
    const hbox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 12,
        margin_top: 10,
        margin_bottom: 10,
        margin_start: 14,
        margin_end: 14,
    });

    const textBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 2,
        hexpand: true,
    });
    const titleLabel = new Gtk.Label({
        label: title,
        halign: Gtk.Align.START,
    });
    titleLabel.add_css_class('heading');
    const subLabel = new Gtk.Label({
        label: subtitle,
        halign: Gtk.Align.START,
        wrap: true,
    });
    subLabel.add_css_class('dim-label');
    textBox.append(titleLabel);
    textBox.append(subLabel);

    controlWidget.valign = Gtk.Align.CENTER;
    hbox.append(textBox);
    hbox.append(controlWidget);
    row.set_child(hbox);
    listBox.append(row);
}

function _makePreviewRow(iconName, titleText, keyLabels) {
    const row = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 10,
    });
    row.add_css_class('ggc-preview-row');

    const icon = new Gtk.Image({gicon: Gio.ThemedIcon.new_from_names([iconName, 'view-grid-symbolic'])});
    icon.add_css_class('ggc-preview-icon');
    row.append(icon);

    const title = new Gtk.Label({
        label: titleText,
        halign: Gtk.Align.START,
        hexpand: true,
    });
    title.add_css_class('ggc-preview-title');
    row.append(title);

    const keysBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 5,
    });
    for (const k of keyLabels) {
        const cap = new Gtk.Label({label: k});
        cap.add_css_class('ggc-preview-keycap');
        keysBox.append(cap);
    }
    row.append(keysBox);

    return {row, title, keysBox};
}

function _lighten(hex, amount) {
    const n = parseInt(hex.slice(1), 16);
    return `#${[n >> 16, (n >> 8) & 255, n & 255]
        .map(v => Math.round(v + (255 - v) * amount).toString(16).padStart(2, '0'))
        .join('')}`;
}

// Mirrors stylesheet.css (scaled to fit the preferences window).
function _buildPreviewCss(theme, opacityPct) {
    const alpha = Math.max(0.20, Math.min(0.95, opacityPct / 100));
    const grad = Themes.glassGradient(theme, alpha);
    const isLight = theme.mode === 'light';
    const borderColor = isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.22)';
    const searchBg = isLight ? 'rgba(255, 255, 255, 0.48)' : Themes.hexToRgba(theme.crust, 0.32);
    const searchBorder = isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.16)';
    const divider = isLight ? 'rgba(76, 79, 105, 0.10)' : 'rgba(255, 255, 255, 0.10)';
    const pillTop = Themes.hexToRgba(_lighten(theme.accent, 0.2), 0.96);
    const pillBottom = Themes.hexToRgba(theme.accent, isLight ? 0.88 : 0.86);
    const keyBg = isLight ? 'rgba(255, 255, 255, 0.62)' : Themes.hexToRgba(theme.crust, 0.80);
    const keyBorder = isLight ? 'rgba(76, 79, 105, 0.18)' : 'rgba(255, 255, 255, 0.08)';
    const shadow = isLight ? 'rgba(76, 79, 105, 0.24)' : 'rgba(0, 0, 0, 0.48)';

    return `
        .ggc-preview-stage {
            border-radius: 18px;
            padding: 22px 20px;
            background-image: linear-gradient(
                135deg,
                #5c7cfa 0%,
                #845ef7 35%,
                #f06595 70%,
                #ff922b 100%
            );
            border: 1px solid rgba(255, 255, 255, 0.18);
        }
        .ggc-preview-panel {
            border-radius: 20px;
            background-image: linear-gradient(180deg, ${grad.start} 0%, ${grad.end} 100%);
            border: 1px solid ${borderColor};
            box-shadow: 0 20px 48px ${shadow};
        }
        .ggc-preview-rim {
            min-height: 1px;
            margin: 0 20px;
            background-image: linear-gradient(90deg,
                rgba(255, 255, 255, 0) 0%,
                rgba(255, 255, 255, 0.75) 50%,
                rgba(255, 255, 255, 0) 100%);
        }
        .ggc-preview-search-box {
            padding: 13px;
            border-bottom: 1px solid ${divider};
        }
        .ggc-preview-search {
            border-radius: 999px;
            padding: 8px 14px;
            background-color: ${searchBg};
            border: 1px solid ${searchBorder};
        }
        .ggc-preview-search-icon {
            -gtk-icon-size: 16px;
            color: ${theme.subtext};
        }
        .ggc-preview-search-text {
            color: ${theme.text};
            font-size: 18px;
        }
        .ggc-preview-list {
            padding: 13px;
        }
        .ggc-preview-row {
            padding: 7px 11px 7px 12px;
            border-radius: 10px;
            border: 1px solid transparent;
        }
        .ggc-preview-pill,
        .ggc-preview-row-selected {
            border-radius: 10px;
            border: 1px solid rgba(255, 255, 255, 0.50);
            background-image: linear-gradient(180deg, ${pillTop} 0%, ${pillBottom} 100%);
        }
        .ggc-preview-hopping .ggc-preview-row-selected {
            border-color: transparent;
            background-image: none;
        }
        .ggc-preview-icon {
            -gtk-icon-size: 18px;
            color: ${theme.text};
        }
        .ggc-preview-title {
            color: ${theme.text};
            font-size: 15px;
        }
        .ggc-preview-row-selected .ggc-preview-icon,
        .ggc-preview-row-selected .ggc-preview-title {
            color: ${theme.onAccent};
        }
        .ggc-preview-keycap {
            border-radius: 5px;
            padding: 2px 7px;
            font-family: monospace;
            font-size: 12px;
            background-color: ${keyBg};
            color: ${theme.text};
            border: 1px solid ${keyBorder};
        }
    `;
}

function buildPrefsWidget() {
    const settings = ExtensionUtils.getSettings();

    // No ScrolledWindow here: GNOME wraps this widget in an Adw.PreferencesPage,
    // which already scrolls; a nested one stays short and scrolls on its own.
    const root = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 16,
        width_request: 640,
        margin_top: 20,
        margin_bottom: 24,
        margin_start: 24,
        margin_end: 24,
    });
    const header = new Gtk.Label({
        label: 'GNOME GUI Control — Liquid Glass & Catppuccin',
        halign: Gtk.Align.START,
    });
    header.add_css_class('title-2');
    root.append(header);

    // Live Preview header + animation test button
    const previewHeaderBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 8,
    });
    const previewHeading = new Gtk.Label({
        label: 'Pré-visualização ao vivo',
        halign: Gtk.Align.START,
        hexpand: true,
    });
    previewHeading.add_css_class('heading');
    const testAnimBtn = new Gtk.Button({label: 'Testar animação'});
    previewHeaderBox.append(previewHeading);
    previewHeaderBox.append(testAnimBtn);
    root.append(previewHeaderBox);

    // Live Preview Stage
    const stage = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL});
    stage.add_css_class('ggc-preview-stage');

    const previewPanel = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 0,
    });
    previewPanel.add_css_class('ggc-preview-panel');

    const rim = new Gtk.Box();
    rim.add_css_class('ggc-preview-rim');
    previewPanel.append(rim);

    const searchBox = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL});
    searchBox.add_css_class('ggc-preview-search-box');
    const searchMock = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 10,
    });
    searchMock.add_css_class('ggc-preview-search');
    const searchIcon = new Gtk.Image({icon_name: 'edit-find-symbolic'});
    searchIcon.add_css_class('ggc-preview-search-icon');
    const searchText = new Gtk.Label({label: 'workspace', xalign: 0.0});
    searchText.add_css_class('ggc-preview-search-text');
    searchMock.append(searchIcon);
    searchMock.append(searchText);
    searchBox.append(searchMock);
    previewPanel.append(searchBox);

    // At rest the selected row draws the pill itself (CSS). While hopping, a
    // free pill on a layer under the rows (they are an overlay on top of it)
    // carries the liquid motion, as in the palette.
    const listOverlay = new Gtk.Overlay();
    listOverlay.add_css_class('ggc-preview-list');
    const pillLayer = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL});
    const pill = new Gtk.Box({valign: Gtk.Align.START, visible: false});
    pill.add_css_class('ggc-preview-pill');
    pillLayer.append(pill);
    listOverlay.set_child(pillLayer);

    const previewList = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 5,
    });
    const rows = [
        _makePreviewRow('view-dual-symbolic', 'Ir para Workspace Abaixo', ['Ctrl', 'Super', '↓']),
        _makePreviewRow('focus-windows-symbolic', 'Maximizar / Restaurar Janela', ['Super', 'M']),
        _makePreviewRow('applications-graphics-symbolic', 'Catppuccin Mocha', ['Escuro']),
    ];
    for (const r of rows)
        previewList.append(r.row);
    listOverlay.add_overlay(previewList);
    listOverlay.set_measure_overlay(previewList, true);
    previewPanel.append(listOverlay);

    stage.append(previewPanel);
    root.append(stage);

    const cssProvider = new Gtk.CssProvider();
    const display = Gdk.Display.get_default();
    if (display) {
        Gtk.StyleContext.add_provider_for_display(
            display,
            cssProvider,
            Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION
        );
    }

    let selected = 0;
    let hopTickId = 0;

    const rowRect = i => {
        const [ok, rect] = rows[i].row.compute_bounds(previewList);
        return ok && rect.size.height > 0 ? rect : null;
    };

    const markSelected = () => rows.forEach((r, i) => {
        if (i === selected)
            r.row.add_css_class('ggc-preview-row-selected');
        else
            r.row.remove_css_class('ggc-preview-row-selected');
    });

    // Kept inside the rows (overshoot past them would resize the preview).
    // shortcut: no widening past the row (margins can't go negative); the
    // palette itself does widen slightly while squashed.
    const setPill = (top, height, widthScale, rowWidth) => {
        const last = rowRect(rows.length - 1);
        const bottom = last ? last.origin.y + last.size.height : top + height;
        top = Math.max(0, top);
        pill.margin_top = Math.round(top);
        pill.height_request = Math.max(1, Math.round(Math.min(height, bottom - top)));
        pill.margin_start = pill.margin_end = Math.max(0, Math.round(rowWidth * (1 - widthScale) / 2));
    };

    markSelected();

    // "Testar animação": liquid hop to the next row (same motion as the palette).
    testAnimBtn.connect('clicked', () => {
        const fromRow = rowRect(selected);
        selected = (selected + 1) % rows.length;
        const r = rowRect(selected);
        if (!fromRow || !r || !settings.get_boolean('enable-animations')) {
            markSelected();
            return;
        }
        // Mid-hop clicks continue from where the pill is.
        const from = hopTickId
            ? {top: pill.margin_top, height: pill.height_request}
            : {top: fromRow.origin.y, height: fromRow.size.height};
        const to = {top: r.origin.y, height: r.size.height};
        if (hopTickId)
            pillLayer.remove_tick_callback(hopTickId);

        listOverlay.add_css_class('ggc-preview-hopping');
        pill.show();
        const start = pillLayer.get_frame_clock().get_frame_time();
        let marked = false;
        hopTickId = pillLayer.add_tick_callback((_widget, clock) => {
            const t = Math.min(1, (clock.get_frame_time() - start) / 1000 / Liquid.LIQUID_MS);
            const f = Liquid.liquidFrame(t, from, to);
            setPill(f.top, f.height, f.widthScale, r.size.width);
            if (!marked && f.lead >= 0.5) {
                marked = true;
                markSelected();
            }
            if (t < 1)
                return GLib.SOURCE_CONTINUE;
            hopTickId = 0;
            pill.hide();
            listOverlay.remove_css_class('ggc-preview-hopping');
            markSelected();
            return GLib.SOURCE_REMOVE;
        });
    });

    function updatePreview() {
        const theme = Themes.getTheme(settings.get_string('theme'));
        rows[2].title.set_label(theme.label);
        rows[2].keysBox.get_first_child().set_label(theme.mode === 'light' ? 'Claro' : 'Escuro');
        cssProvider.load_from_data(_buildPreviewCss(theme, settings.get_int('glass-opacity')));
    }

    const changedSignal = settings.connect('changed', () => updatePreview());
    root.connect('destroy', () => {
        settings.disconnect(changedSignal);
        if (display)
            Gtk.StyleContext.remove_provider_for_display(display, cssProvider);
    });

    updatePreview();

    const listBox = new Gtk.ListBox({
        selection_mode: Gtk.SelectionMode.NONE,
    });
    listBox.add_css_class('boxed-list');
    root.append(listBox);

    // 1. Theme selector (6 Catppuccin themes)
    const themeLabels = Themes.THEMES.map(t => t.label);
    const themeIds = Themes.THEMES.map(t => t.id);
    const themeDropdown = Gtk.DropDown.new_from_strings(themeLabels);
    const currentTheme = settings.get_string('theme');
    const initialIdx = Math.max(0, themeIds.indexOf(currentTheme));
    themeDropdown.set_selected(initialIdx);
    themeDropdown.connect('notify::selected', () => {
        const idx = themeDropdown.get_selected();
        if (idx >= 0 && idx < themeIds.length)
            settings.set_string('theme', themeIds[idx]);
    });
    _addRow(
        listBox,
        'Tema',
        'Catppuccin (3 claros e 3 escuros) ou macOS (claro e escuro)',
        themeDropdown
    );

    // 2. Shortcut entry
    const shortcutBox = new Gtk.Box({orientation: Gtk.Orientation.HORIZONTAL, spacing: 6});
    const currentBindings = settings.get_strv('toggle-shortcut');
    const shortcutEntry = new Gtk.Entry({
        text: currentBindings[0] || '<Super><Shift>p',
        width_chars: 18,
    });
    const applyBtn = new Gtk.Button({label: 'Aplicar'});
    applyBtn.connect('clicked', () => {
        const val = shortcutEntry.get_text().trim();
        if (val)
            settings.set_strv('toggle-shortcut', [val]);
    });
    shortcutBox.append(shortcutEntry);
    shortcutBox.append(applyBtn);
    _addRow(
        listBox,
        'Atalho Global',
        'Formato GTK, ex: <Super><Shift>p ou <Ctrl><Alt>space',
        shortcutBox
    );

    // 3. Enable Liquid Glass blur
    const blurSwitch = new Gtk.Switch();
    settings.bind('enable-blur', blurSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);
    _addRow(
        listBox,
        'Desfoque Liquid Glass (Blur)',
        'Aplica desfoque gaussiano em tempo real atrás da paleta (Shell.BlurEffect)',
        blurSwitch
    );

    // 4. Blur sigma
    const sigmaSpin = Gtk.SpinButton.new_with_range(0, 60, 2);
    settings.bind('blur-sigma', sigmaSpin, 'value', Gio.SettingsBindFlags.DEFAULT);
    _addRow(
        listBox,
        'Intensidade do Desfoque (Sigma)',
        'Controla o raio do desfoque (0 a 60)',
        sigmaSpin
    );

    // 5. Glass opacity
    const opacitySpin = Gtk.SpinButton.new_with_range(20, 95, 2);
    settings.bind('glass-opacity', opacitySpin, 'value', Gio.SettingsBindFlags.DEFAULT);
    _addRow(
        listBox,
        'Opacidade do Vidro (%)',
        'Transparência da superfície do painel (20% a 95%)',
        opacitySpin
    );

    // 6. Animations toggle
    const animSwitch = new Gtk.Switch();
    settings.bind('enable-animations', animSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);
    _addRow(
        listBox,
        'Animações Liquid Glass',
        'Animações fluidas de entrada, saída, seleção e troca de tema',
        animSwitch
    );

    // 7. Pop Shell integration
    const popSwitch = new Gtk.Switch();
    settings.bind('show-pop-shell-commands', popSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);
    _addRow(
        listBox,
        'Exibir Atalhos do Pop Shell',
        'Mostra comandos de tiling do Pop Shell quando instalado',
        popSwitch
    );

    // Apply theme to the Glass system theme (only when its schema is installed)
    if (_glassSchemaInstalled()) {
        const sysSwitch = new Gtk.Switch();
        settings.bind('apply-to-system', sysSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);
        _addRow(
            listBox,
            'Aplicar tema ao sistema',
            'Troca também o tema dos apps, da barra e do dock (requer o tema Glass)',
            sysSwitch
        );
    }

    // 8. GitHub repo for self-update
    const repoBox = new Gtk.Box({orientation: Gtk.Orientation.HORIZONTAL, spacing: 6});
    const repoEntry = new Gtk.Entry({
        text: settings.get_string('update-repo') || 'luancomputacao/gnome-gui-control',
        width_chars: 26,
    });
    const saveRepoBtn = new Gtk.Button({label: 'Salvar'});
    saveRepoBtn.connect('clicked', () => {
        const val = repoEntry.get_text().trim();
        if (val)
            settings.set_string('update-repo', val);
    });
    repoBox.append(repoEntry);
    repoBox.append(saveRepoBtn);
    _addRow(
        listBox,
        'Repositório GitHub (Self-Update)',
        'Formato owner/repo usado pelo comando Atualizar Extensão',
        repoBox
    );

    return root;
}
