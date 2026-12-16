/* exported parseAccelerator, formatShortcut, loadCommands, scoreEntry */

const {Gio, Meta} = imports.gi;
const Main = imports.ui.main;
const ExtensionUtils = imports.misc.extensionUtils;
const Me = ExtensionUtils.getCurrentExtension();
const Themes = Me.imports.themes;
const Updater = Me.imports.updater;

const MODIFIER_DISPLAY = {
    super: 'Super',
    primary: 'Ctrl',
    control: 'Ctrl',
    ctrl: 'Ctrl',
    shift: 'Shift',
    alt: 'Alt',
    mod1: 'Alt',
    mod4: 'Super',
};

const KEY_DISPLAY = {
    return: 'Enter',
    kp_enter: 'Enter',
    escape: 'Esc',
    slash: '/',
    space: 'Space',
    above_tab: '`',
    tab: 'Tab',
    iso_left_tab: 'Tab',
    print: 'Print',
    delete: 'Del',
    backspace: 'Backspace',
    home: 'Home',
    end: 'End',
    up: '↑',
    down: '↓',
    left: '←',
    right: '→',
    kp_up: '↑',
    kp_down: '↓',
    kp_left: '←',
    kp_right: '→',
};

function _stripAccents(text) {
    return (text || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

function parseAccelerator(accel) {
    if (!accel || accel === 'disabled')
        return [];

    const modMatches = accel.match(/<([^>]+)>/g) || [];
    const keyPart = accel.replace(/<[^>]+>/g, '').trim();
    if (!keyPart)
        return [];

    const keys = [];
    const seen = new Set();
    for (const rawMod of modMatches) {
        const modName = rawMod.slice(1, -1).toLowerCase();
        const label = MODIFIER_DISPLAY[modName] || (modName.charAt(0).toUpperCase() + modName.slice(1));
        if (!seen.has(label)) {
            seen.add(label);
            keys.push(label);
        }
    }

    const keyLower = keyPart.toLowerCase();
    let keyLabel = KEY_DISPLAY[keyLower];
    if (!keyLabel)
        keyLabel = keyPart.length === 1 ? keyPart.toUpperCase() : keyPart;

    keys.push(keyLabel);
    return keys;
}

function formatShortcut(bindings) {
    if (!bindings || bindings.length === 0)
        return [];
    const valid = bindings.filter(b => b && b.trim() && b.trim().toLowerCase() !== 'disabled');
    if (valid.length === 0)
        return [];

    const preferred =
        valid.find(b => b.includes('<Super>') && !b.includes('KP_')) ||
        valid.find(b => !b.includes('KP_')) ||
        valid[0];

    return parseAccelerator(preferred);
}

function _readBinding(schemaCache, schemaSource, schemaId, key) {
    if (!schemaSource)
        return [];

    if (!(schemaId in schemaCache)) {
        const schema = schemaSource.lookup(schemaId, true);
        schemaCache[schemaId] = schema ? Gio.Settings.new(schemaId) : null;
    }

    const gsettings = schemaCache[schemaId];
    if (!gsettings || !gsettings.settings_schema.has_key(key))
        return [];

    return formatShortcut(gsettings.get_strv(key));
}

function _switchWorkspaceDelta(delta) {
    const wm = global.workspace_manager;
    const current = wm.get_active_workspace_index();
    const target = Math.max(0, Math.min(wm.n_workspaces - 1, current + delta));
    if (target !== current)
        wm.get_workspace_by_index(target).activate(global.get_current_time());
}

function _switchWorkspaceIndex(index) {
    const wm = global.workspace_manager;
    const clamped = Math.max(0, Math.min(wm.n_workspaces - 1, index));
    wm.get_workspace_by_index(clamped).activate(global.get_current_time());
}

function _moveFocusedWindowToWorkspaceDelta(delta) {
    const win = global.display.focus_window;
    if (!win)
        return;
    const wm = global.workspace_manager;
    const current = wm.get_active_workspace_index();
    const targetIdx = Math.max(0, Math.min(wm.n_workspaces - 1, current + delta));
    const targetWs = wm.get_workspace_by_index(targetIdx);
    if (targetWs) {
        win.change_workspace(targetWs);
        targetWs.activate(global.get_current_time());
    }
}

function _moveFocusedWindowToWorkspaceIndex(index) {
    const win = global.display.focus_window;
    if (!win)
        return;
    const wm = global.workspace_manager;
    const clamped = Math.max(0, Math.min(wm.n_workspaces - 1, index));
    const targetWs = wm.get_workspace_by_index(clamped);
    if (targetWs) {
        win.change_workspace(targetWs);
        targetWs.activate(global.get_current_time());
    }
}

function _snapFocusedWindow(side) {
    const win = global.display.focus_window;
    if (!win)
        return;
    if (win.get_maximized() !== 0)
        win.unmaximize(Meta.MaximizeFlags.BOTH);

    const monitorIdx = win.get_monitor();
    const workArea = Main.layoutManager.getWorkAreaForMonitor(monitorIdx);
    const halfWidth = Math.floor(workArea.width / 2);
    const x = side === 'left' ? workArea.x : workArea.x + halfWidth;

    win.move_resize_frame(true, x, workArea.y, halfWidth, workArea.height);
}

function _moveFocusedWindowToMonitor(direction) {
    const win = global.display.focus_window;
    if (!win)
        return;
    const currentMonitor = win.get_monitor();
    const targetMonitor = global.display.get_monitor_neighbor_index(currentMonitor, direction);
    if (targetMonitor !== -1)
        win.move_to_monitor(targetMonitor);
}

function _spawnDetached(argv) {
    try {
        Gio.Subprocess.new(argv, Gio.SubprocessFlags.NONE);
    } catch (e) {
        logError(e, `[gnome-gui-control] Failed to spawn: ${argv.join(' ')}`);
    }
}

function loadCommands(settings) {
    const schemaSource = Gio.SettingsSchemaSource.get_default();
    const schemaCache = {};
    const bind = (schemaId, key) => _readBinding(schemaCache, schemaSource, schemaId, key);

    const commands = [
        // Workspaces
        {
            category: 'Workspaces',
            title: 'Ir para Workspace Acima',
            keywords: 'switch workspace up area de trabalho anterior cima',
            keys: bind('org.gnome.desktop.wm.keybindings', 'switch-to-workspace-up'),
            action: () => _switchWorkspaceDelta(-1),
        },
        {
            category: 'Workspaces',
            title: 'Ir para Workspace Abaixo',
            keywords: 'switch workspace down area de trabalho proximo baixo',
            keys: bind('org.gnome.desktop.wm.keybindings', 'switch-to-workspace-down'),
            action: () => _switchWorkspaceDelta(1),
        },
        {
            category: 'Workspaces',
            title: 'Ir para o Primeiro Workspace',
            keywords: 'switch workspace first inicio 1 area de trabalho',
            keys: bind('org.gnome.desktop.wm.keybindings', 'switch-to-workspace-1'),
            action: () => _switchWorkspaceIndex(0),
        },
        {
            category: 'Workspaces',
            title: 'Ir para o Último Workspace',
            keywords: 'switch workspace last fim area de trabalho',
            keys: bind('org.gnome.desktop.wm.keybindings', 'switch-to-workspace-last'),
            action: () => _switchWorkspaceIndex(global.workspace_manager.n_workspaces - 1),
        },
        {
            category: 'Workspaces',
            title: 'Mover Janela para Workspace Acima',
            keywords: 'move window workspace up area de trabalho cima',
            keys: bind('org.gnome.shell.extensions.pop-shell', 'pop-workspace-up'),
            action: () => _moveFocusedWindowToWorkspaceDelta(-1),
        },
        {
            category: 'Workspaces',
            title: 'Mover Janela para Workspace Abaixo',
            keywords: 'move window workspace down area de trabalho baixo',
            keys: bind('org.gnome.shell.extensions.pop-shell', 'pop-workspace-down'),
            action: () => _moveFocusedWindowToWorkspaceDelta(1),
        },
        {
            category: 'Workspaces',
            title: 'Mover Janela para o Primeiro Workspace',
            keywords: 'move window workspace first 1 area de trabalho',
            keys: bind('org.gnome.desktop.wm.keybindings', 'move-to-workspace-1'),
            action: () => _moveFocusedWindowToWorkspaceIndex(0),
        },
        {
            category: 'Workspaces',
            title: 'Mover Janela para o Último Workspace',
            keywords: 'move window workspace last fim area de trabalho',
            keys: bind('org.gnome.desktop.wm.keybindings', 'move-to-workspace-last'),
            action: () => _moveFocusedWindowToWorkspaceIndex(global.workspace_manager.n_workspaces - 1),
        },
        {
            category: 'Workspaces',
            title: 'Visão Geral de Workspaces e Janelas (Overview)',
            keywords: 'overview atividades workspaces janelas',
            keys: bind('org.gnome.shell.keybindings', 'toggle-overview'),
            action: () => Main.overview.toggle(),
        },

        // Janelas
        {
            category: 'Janelas',
            title: 'Maximizar / Restaurar Janela',
            keywords: 'maximize restore window tamanho tela',
            keys: bind('org.gnome.desktop.wm.keybindings', 'toggle-maximized'),
            action: () => {
                const win = global.display.focus_window;
                if (!win)
                    return;
                if (win.get_maximized() === Meta.MaximizeFlags.BOTH)
                    win.unmaximize(Meta.MaximizeFlags.BOTH);
                else
                    win.maximize(Meta.MaximizeFlags.BOTH);
            },
        },
        {
            category: 'Janelas',
            title: 'Encaixar Janela à Esquerda (Half Tile)',
            keywords: 'snap tile left metade esquerda',
            keys: bind('org.gnome.mutter.keybindings', 'toggle-tiled-left'),
            action: () => _snapFocusedWindow('left'),
        },
        {
            category: 'Janelas',
            title: 'Encaixar Janela à Direita (Half Tile)',
            keywords: 'snap tile right metade direita',
            keys: bind('org.gnome.mutter.keybindings', 'toggle-tiled-right'),
            action: () => _snapFocusedWindow('right'),
        },
        {
            category: 'Janelas',
            title: 'Minimizar Janela Atual',
            keywords: 'minimize hide window esconder janela',
            keys: bind('org.gnome.desktop.wm.keybindings', 'minimize'),
            action: () => {
                const win = global.display.focus_window;
                if (win)
                    win.minimize();
            },
        },
        {
            category: 'Janelas',
            title: 'Fechar Janela Atual',
            keywords: 'close quit kill window encerrar',
            keys: bind('org.gnome.desktop.wm.keybindings', 'close'),
            action: () => {
                const win = global.display.focus_window;
                if (win)
                    win.delete(global.get_current_time());
            },
        },
        {
            category: 'Janelas',
            title: 'Alternar Sempre Visível no Topo (Always on Top)',
            keywords: 'always on top above pin fixar janela',
            keys: bind('org.gnome.desktop.wm.keybindings', 'always-on-top'),
            action: () => {
                const win = global.display.focus_window;
                if (!win)
                    return;
                if (win.is_above())
                    win.unmake_above();
                else
                    win.make_above();
            },
        },
        {
            category: 'Janelas',
            title: 'Alternar Tela Cheia (Fullscreen)',
            keywords: 'fullscreen tela cheia janela',
            keys: bind('org.gnome.desktop.wm.keybindings', 'toggle-fullscreen'),
            action: () => {
                const win = global.display.focus_window;
                if (!win)
                    return;
                if (win.is_fullscreen())
                    win.unmake_fullscreen();
                else
                    win.make_fullscreen();
            },
        },

        // Monitores
        {
            category: 'Monitores',
            title: 'Mover Janela para Monitor à Esquerda',
            keywords: 'move window monitor left tela display esquerda',
            keys: bind('org.gnome.shell.extensions.pop-shell', 'pop-monitor-left'),
            action: () => _moveFocusedWindowToMonitor(Meta.DisplayDirection.LEFT),
        },
        {
            category: 'Monitores',
            title: 'Mover Janela para Monitor à Direita',
            keywords: 'move window monitor right tela display direita',
            keys: bind('org.gnome.shell.extensions.pop-shell', 'pop-monitor-right'),
            action: () => _moveFocusedWindowToMonitor(Meta.DisplayDirection.RIGHT),
        },

        // Sistema
        {
            category: 'Sistema',
            title: 'Mostrar Grade de Aplicativos',
            keywords: 'applications apps menu grade',
            keys: bind('org.gnome.shell.keybindings', 'toggle-application-view'),
            action: () => Main.overview.showApps(),
        },
        {
            category: 'Sistema',
            title: 'Abrir/Fechar Central de Notificações',
            keywords: 'notifications calendar calendario mensagens',
            keys: bind('org.gnome.shell.keybindings', 'toggle-message-tray'),
            action: () => {
                const dateMenu = Main.panel.statusArea.dateMenu;
                if (dateMenu)
                    dateMenu.menu.toggle();
            },
        },
        {
            category: 'Sistema',
            title: 'Bloquear Tela',
            keywords: 'lock screen bloquear sessao',
            keys: bind('org.gnome.settings-daemon.plugins.media-keys', 'screensaver'),
            action: () => Main.screenShield.lock(true),
        },
        {
            category: 'Sistema',
            title: 'Abrir Configurações de Atalhos do Sistema',
            keywords: 'settings keyboard shortcuts configurar atalhos teclado',
            keys: ['App'],
            action: () => _spawnDetached(['gnome-control-center', 'keyboard']),
        },
        {
            category: 'Sistema',
            title: 'Preferências da GNOME GUI Control (Temas e Blur)',
            keywords: 'preferences config settings tema catppuccin blur opacidade',
            keys: ['Prefs'],
            action: () => ExtensionUtils.openPrefs(),
        },
        {
            category: 'Sistema',
            title: 'Atualizar Extensão (GNOME GUI Control)',
            keywords: 'update atualizar upgrade versao github release self-update',
            keys: ['Update'],
            action: () => Updater.checkAndUpdate(settings, Me.metadata),
        },
    ];

    // Pop Shell info / cheatsheet entries when enabled and installed
    const showPop = settings ? settings.get_boolean('show-pop-shell-commands') : true;
    if (showPop && schemaSource && schemaSource.lookup('org.gnome.shell.extensions.pop-shell', true)) {
        const popCommands = [
            ['toggle-tiling', 'Atalho Pop Shell: Alternar Auto-Tiling', 'tile auto tiling pop shell'],
            ['toggle-floating', 'Atalho Pop Shell: Alternar Janela Flutuante', 'float floating janela'],
            ['toggle-stacking-global', 'Atalho Pop Shell: Alternar Empilhamento (Stacking)', 'stack stacking abas'],
            ['tile-orientation', 'Atalho Pop Shell: Alternar Orientação do Tiling', 'orientation orientacao split'],
            ['tile-enter', 'Atalho Pop Shell: Modo de Ajuste de Janela', 'adjust resize move'],
        ];
        for (const [key, title, keywords] of popCommands) {
            const keys = bind('org.gnome.shell.extensions.pop-shell', key);
            if (keys.length > 0) {
                commands.push({
                    category: 'Tiling',
                    title,
                    keywords,
                    keys,
                    action: () => Main.notify('GNOME GUI Control', `${title}: ${keys.join('+')}`),
                });
            }
        }
        commands.push({
            category: 'Tiling',
            title: 'Abrir Cheatsheet de Atalhos do Pop Shell',
            keywords: 'pop shell shortcuts cheatsheet ajuda',
            keys: ['App'],
            action: () => _spawnDetached(['pop-shell-shortcuts']),
        });
    }

    // Live theme switcher commands for all 6 Catppuccin themes
    for (const theme of Themes.THEMES) {
        commands.push({
            category: 'Tema',
            title: `Tema: ${theme.label}`,
            keywords: `theme tema catppuccin ${theme.id} ${theme.mode} claro escuro light dark`,
            keys: [theme.mode === 'light' ? 'Claro' : 'Escuro'],
            action: () => {
                if (settings)
                    settings.set_string('theme', theme.id);
            },
        });
    }

    return commands;
}

function scoreEntry(entry, query) {
    const q = _stripAccents(query);
    if (!q)
        return 0;

    const titleN = _stripAccents(entry.title);
    const catN = _stripAccents(entry.category);
    const kwN = _stripAccents(entry.keywords);
    const scN = _stripAccents((entry.keys || []).join('+'));
    const haystack = `${catN} ${titleN} ${kwN} ${scN}`;

    const tokens = q.split(/\s+/).filter(Boolean);
    if (tokens.every(tok => haystack.includes(tok))) {
        if (titleN.startsWith(q))
            return 1;
        if (titleN.split(/\s+/).some(w => w.startsWith(tokens[0])))
            return 2;
        if (titleN.includes(q))
            return 3;
        if (tokens.some(tok => catN.includes(tok)))
            return 4;
        return 5;
    }

    if (tokens.length === 1) {
        const tok = tokens[0];
        let idx = 0;
        for (let i = 0; i < haystack.length; i++) {
            if (haystack[i] === tok[idx]) {
                idx++;
                if (idx === tok.length)
                    return 20;
            }
        }
    }

    return null;
}
