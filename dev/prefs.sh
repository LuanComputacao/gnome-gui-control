#!/bin/bash
# Renderiza a janela de preferências sem sessão gráfica (Xvfb), como o GNOME a abre.
# uso: dev/prefs.sh <saída-sem-.png> [tema=mocha] [largura=690] [altura=880] [hop]
# Com "hop", clica em "Testar animação" e salva também <saída>-hop{90,180,320,1200}.png.
set -u
. "$(dirname "$0")/lib.sh"
OUT=${1:?uso: dev/prefs.sh <saída-sem-.png> [tema] [largura] [altura] [hop]}
need gjs xvfb-run glib-compile-schemas
mkdir -p "$WORK/prefs-schemas" "$(dirname "$OUT")"
cp "$REPO"/schemas/*.xml "$WORK/prefs-schemas/" && glib-compile-schemas "$WORK/prefs-schemas/" || exit 1
# glass-theme no layout real de extensões (sem GSETTINGS_SCHEMA_DIR), para a opção de sync aparecer.
# GGC_NO_GLASS=1 não instala, para conferir que a opção some.
GLASS=${GGC_GLASS_DIR:-$REPO/../glass-theme}/extension
export XDG_DATA_HOME=$WORK/prefs-share
GEXT=$XDG_DATA_HOME/gnome-shell/extensions/glass-theme@luancomputacao
rm -rf "$XDG_DATA_HOME"
if [ -z "${GGC_NO_GLASS:-}" ] && [ -d "$GLASS/schemas" ]; then
    mkdir -p "$GEXT" && cp -r "$GLASS/schemas" "$GEXT/" && glib-compile-schemas "$GEXT/schemas/" || exit 1
fi
GSETTINGS_BACKEND=memory GGC_SCHEMA_DIR=$WORK/prefs-schemas GSK_RENDERER=cairo \
    xvfb-run -a -s "-screen 0 1600x1400x24" \
    gjs "$REPO/dev/prefs/render.js" "$REPO" "$REPO/dev/prefs/stub" "$OUT" "${2:-mocha}" "${3:-690}" "${4:-880}" ${5:-} 2>&1 |
    grep -viE 'libEGL|dbus|portal|accessibility|^$'
