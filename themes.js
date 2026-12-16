/* exported THEMES, THEME_MAP, getTheme, hexToRgba, glassGradient */

var THEMES = [
    {
        id: 'latte',
        label: 'Catppuccin Latte (Claro · Blue)',
        mode: 'light',
        base: '#eff1f5',
        mantle: '#e6e9ef',
        crust: '#dce0e8',
        text: '#4c4f69',
        subtext: '#6c6f85',
        accent: '#1e66f5',
    },
    {
        id: 'latte-mauve',
        label: 'Catppuccin Latte Mauve (Claro · Mauve)',
        mode: 'light',
        base: '#eff1f5',
        mantle: '#e6e9ef',
        crust: '#dce0e8',
        text: '#4c4f69',
        subtext: '#6c6f85',
        accent: '#8839ef',
    },
    {
        id: 'latte-rose',
        label: 'Catppuccin Latte Rose (Claro · Rose)',
        mode: 'light',
        base: '#eff1f5',
        mantle: '#e6e9ef',
        crust: '#dce0e8',
        text: '#4c4f69',
        subtext: '#6c6f85',
        accent: '#ea76cb',
    },
    {
        id: 'frappe',
        label: 'Catppuccin Frappé (Escuro · Suave)',
        mode: 'dark',
        base: '#303446',
        mantle: '#292c3c',
        crust: '#232634',
        text: '#c6d0f5',
        subtext: '#a5adce',
        accent: '#8caaee',
    },
    {
        id: 'macchiato',
        label: 'Catppuccin Macchiato (Escuro · Equilibrado)',
        mode: 'dark',
        base: '#24273a',
        mantle: '#1e2030',
        crust: '#181926',
        text: '#cad3f5',
        subtext: '#a5adcb',
        accent: '#b7bdf8',
    },
    {
        id: 'mocha',
        label: 'Catppuccin Mocha (Escuro · Profundo)',
        mode: 'dark',
        base: '#1e1e2e',
        mantle: '#181825',
        crust: '#11111b',
        text: '#cdd6f4',
        subtext: '#a6adc8',
        accent: '#cba6f7',
    },
];

var THEME_MAP = {};
for (let i = 0; i < THEMES.length; i++) {
    THEME_MAP[THEMES[i].id] = THEMES[i];
}

function getTheme(id) {
    return THEME_MAP[id] || THEME_MAP.mocha;
}

function hexToRgba(hex, alpha) {
    let clean = (hex || '#1e1e2e').replace('#', '');
    if (clean.length === 3) {
        clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function glassGradient(theme, alpha) {
    const topAlpha = Math.max(0.18, alpha - 0.08);
    const bottomAlpha = Math.min(0.96, alpha + 0.06);
    return {
        start: hexToRgba(theme.base, topAlpha),
        end: hexToRgba(theme.mantle, bottomAlpha),
    };
}
