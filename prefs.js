/* exported init, buildPrefsWidget */

const {Gdk, Gio, GLib, Gtk} = imports.gi;
const ExtensionUtils = imports.misc.extensionUtils;
const Me = ExtensionUtils.getCurrentExtension();
const Themes = Me.imports.themes;

function init() {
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

function _makePreviewRow(category, titleText, keyLabels, selected) {
    const row = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 10,
    });
    row.add_css_class('ggc-preview-row');
    if (selected)
        row.add_css_class('ggc-preview-row-selected');

    const badge = new Gtk.Label({label: category});
    badge.add_css_class('ggc-preview-badge');
    row.append(badge);

    const title = new Gtk.Label({
        label: titleText,
        halign: Gtk.Align.START,
        hexpand: true,
    });
    title.add_css_class('ggc-preview-title');
    row.append(title);

    const keysBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 4,
    });
    for (const k of keyLabels) {
        const cap = new Gtk.Label({label: k});
        cap.add_css_class('ggc-preview-keycap');
        keysBox.append(cap);
    }
    row.append(keysBox);

    return {row, title, keysBox};
}

function _buildPreviewCss(theme, opacityPct, enableBlur, blurSigma, enableAnimations) {
    const alpha = Math.max(0.20, Math.min(0.95, opacityPct / 100));
    const grad = Themes.glassGradient(theme, alpha);
    const isLight = theme.mode === 'light';
    const borderColor = isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.24)';
    const rimColor = isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.34)';
    const searchBg = isLight ? 'rgba(255, 255, 255, 0.54)' : 'rgba(255, 255, 255, 0.09)';
    const searchBorder = isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.18)';
    const selBgStart = Themes.hexToRgba(theme.accent, isLight ? 0.22 : 0.30);
    const selBgEnd = Themes.hexToRgba(theme.accent, isLight ? 0.13 : 0.17);
    const selBorder = Themes.hexToRgba(theme.accent, 0.52);
    const badgeBg = Themes.hexToRgba(theme.accent, 0.16);
    const badgeBorder = Themes.hexToRgba(theme.accent, 0.30);
    const badgeColor = (theme.id === 'latte-rose') ? '#b23892' : theme.accent;
    const keyBg = isLight ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 255, 255, 0.10)';
    const keyBorder = isLight ? 'rgba(76, 79, 105, 0.20)' : 'rgba(255, 255, 255, 0.22)';
    const footerBg = isLight ? 'rgba(255, 255, 255, 0.24)' : 'rgba(0, 0, 0, 0.18)';
    const divider = isLight ? 'rgba(76, 79, 105, 0.12)' : 'rgba(255, 255, 255, 0.10)';
    const shadow = isLight ? 'rgba(76, 79, 105, 0.24)' : 'rgba(0, 0, 0, 0.48)';
    const transitionMs = enableAnimations ? '260ms' : '0ms';
    const blurHintShadow = enableBlur && blurSigma > 0
        ? `0 20px 48px ${shadow}`
        : `0 12px 26px ${shadow}`;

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
            border-radius: 24px;
            background-image: linear-gradient(180deg, ${grad.start} 0%, ${grad.end} 100%);
            border: 1px solid ${borderColor};
            box-shadow: inset 0 1px 0 ${rimColor}, ${blurHintShadow};
            transition: all ${transitionMs} cubic-bezier(0.22, 1, 0.36, 1);
        }
        .ggc-preview-panel.ggc-preview-pulse {
            transform: scale(0.92) translateY(8px);
            opacity: 0.55;
        }
        .ggc-preview-rim {
            min-height: 1px;
            margin: 0 24px;
            background-color: ${rimColor};
        }
        .ggc-preview-search-box {
            padding: 12px 14px 10px 14px;
            border-bottom: 1px solid ${divider};
        }
        .ggc-preview-search {
            border-radius: 999px;
            padding: 8px 14px;
            background-color: ${searchBg};
            border: 1px solid ${searchBorder};
            color: ${theme.text};
            font-size: 13px;
        }
        .ggc-preview-list {
            padding: 8px 10px;
        }
        .ggc-preview-row {
            padding: 7px 10px;
            border-radius: 12px;
            border: 1px solid transparent;
        }
        .ggc-preview-row-selected {
            background-image: linear-gradient(180deg, ${selBgStart} 0%, ${selBgEnd} 100%);
            border: 1px solid ${selBorder};
        }
        .ggc-preview-badge {
            border-radius: 999px;
            padding: 2px 8px;
            font-size: 10px;
            font-weight: bold;
            background-color: ${badgeBg};
            color: ${badgeColor};
            border: 1px solid ${badgeBorder};
            min-width: 72px;
        }
        .ggc-preview-title {
            color: ${theme.text};
            font-size: 12px;
        }
        .ggc-preview-keycap {
            border-radius: 6px;
            padding: 1px 6px;
            font-family: monospace;
            font-size: 10px;
            font-weight: bold;
            background-color: ${keyBg};
            color: ${theme.text};
            border: 1px solid ${keyBorder};
        }
        .ggc-preview-footer {
            padding: 7px 14px;
            border-top: 1px solid ${divider};
            background-color: ${footerBg};
            border-bottom-left-radius: 24px;
            border-bottom-right-radius: 24px;
        }
        .ggc-preview-footer-label {
            color: ${theme.subtext};
            font-size: 10px;
        }
    `;
}

function buildPrefsWidget() {
    const settings = ExtensionUtils.getSettings();

    const scrolled = new Gtk.ScrolledWindow({
        hscrollbar_policy: Gtk.PolicyType.NEVER,
        vscrollbar_policy: Gtk.PolicyType.AUTOMATIC,
        min_content_width: 640,
        min_content_height: 620,
    });

    const root = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 16,
        margin_top: 20,
        margin_bottom: 24,
        margin_start: 24,
        margin_end: 24,
    });
    scrolled.set_child(root);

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
    const pulseBtn = new Gtk.Button({label: 'Testar animação'});
    previewHeaderBox.append(previewHeading);
    previewHeaderBox.append(pulseBtn);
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
    const searchMock = new Gtk.Label({
        label: '⌕   workspace',
        halign: Gtk.Align.FILL,
        xalign: 0.0,
    });
    searchMock.add_css_class('ggc-preview-search');
    searchBox.append(searchMock);
    previewPanel.append(searchBox);

    const previewList = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 4,
    });
    previewList.add_css_class('ggc-preview-list');

    const row1 = _makePreviewRow('Workspaces', 'Ir para Workspace Abaixo', ['Ctrl', 'Super', '↓'], true);
    const row2 = _makePreviewRow('Janelas', 'Maximizar / Restaurar Janela', ['Super', 'M'], false);
    const row3 = _makePreviewRow('Tema', 'Catppuccin Mocha', ['Escuro'], false);
    previewList.append(row1.row);
    previewList.append(row2.row);
    previewList.append(row3.row);
    previewPanel.append(previewList);

    const previewFooter = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 8,
    });
    previewFooter.add_css_class('ggc-preview-footer');
    const footerLeft = new Gtk.Label({
        label: 'Atalho: <Super><Shift>p',
        halign: Gtk.Align.START,
        hexpand: true,
    });
    footerLeft.add_css_class('ggc-preview-footer-label');
    const footerRight = new Gtk.Label({
        label: 'Blur: 32px  •  Vidro: 58%',
        halign: Gtk.Align.END,
    });
    footerRight.add_css_class('ggc-preview-footer-label');
    previewFooter.append(footerLeft);
    previewFooter.append(footerRight);
    previewPanel.append(previewFooter);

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

    let pulseTimerId = 0;

    function updatePreview() {
        const themeId = settings.get_string('theme');
        const theme = Themes.getTheme(themeId);
        const opacityPct = settings.get_int('glass-opacity');
        const enableBlur = settings.get_boolean('enable-blur');
        const blurSigma = settings.get_int('blur-sigma');
        const enableAnimations = settings.get_boolean('enable-animations');
        const shortcuts = settings.get_strv('toggle-shortcut');
        const shortcutText = shortcuts[0] || '<Super><Shift>p';

        row3.title.set_label(theme.label);
        const modeCap = row3.keysBox.get_first_child();
        if (modeCap && typeof modeCap.set_label === 'function')
            modeCap.set_label(theme.mode === 'light' ? 'Claro' : 'Escuro');

        footerLeft.set_label(`Atalho: ${shortcutText}`);
        const blurLabel = enableBlur ? `Blur: ${blurSigma}px` : 'Blur: Off';
        const animLabel = enableAnimations ? 'Anim: On' : 'Anim: Off';
        footerRight.set_label(`${blurLabel}  •  Vidro: ${opacityPct}%  •  ${animLabel}`);

        const css = _buildPreviewCss(theme, opacityPct, enableBlur, blurSigma, enableAnimations);
        cssProvider.load_from_data(css, -1);
    }

    pulseBtn.connect('clicked', () => {
        if (!settings.get_boolean('enable-animations'))
            return;
        if (pulseTimerId) {
            GLib.source_remove(pulseTimerId);
            pulseTimerId = 0;
        }
        previewPanel.add_css_class('ggc-preview-pulse');
        pulseTimerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 220, () => {
            previewPanel.remove_css_class('ggc-preview-pulse');
            pulseTimerId = 0;
            return GLib.SOURCE_REMOVE;
        });
    });

    const changedSignal = settings.connect('changed', () => updatePreview());
    scrolled.connect('destroy', () => {
        if (changedSignal)
            settings.disconnect(changedSignal);
        if (pulseTimerId) {
            GLib.source_remove(pulseTimerId);
            pulseTimerId = 0;
        }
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
        'Tema Catppuccin',
        'Escolha entre 3 temas claros (Latte) e 3 escuros (Frappé, Macchiato, Mocha)',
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

    return scrolled;
}
