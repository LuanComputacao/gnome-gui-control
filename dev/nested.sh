#!/bin/bash
# Roda o código atual da extensão num GNOME Shell aninhado, com um harness que
# dirige a paleta, e captura a tela a cada "GGC-SHOT <nome>" que o harness logar.
#
# uso: dev/nested.sh dev/harness/<nome>.js
# saída: $GGC_WORK/shots/<nome>.png (padrão /tmp/ggc-test) e as linhas GGC-* do log
#
# Requer sessão X11 (a captura usa "import" na janela do shell aninhado) e a
# extensão habilitada no dconf do usuário: o shell aninhado lê o dconf real.
set -u
. "$(dirname "$0")/lib.sh"
HARNESS=${1:?uso: dev/nested.sh dev/harness/<nome>.js}
need gnome-shell dbus-run-session xwininfo import glib-compile-schemas
make_backgrounds

# 1. Cópia de teste: o repo atual + o harness chamado logo depois do enable().
mkdir -p "$EXT/schemas" "$WORK/shots"
cp "$REPO"/{metadata.json,extension.js,commands.js,themes.js,liquid.js,updater.js,prefs.js,stylesheet.css} "$EXT/"
cp "$REPO"/schemas/*.xml "$EXT/schemas/" && glib-compile-schemas "$EXT/schemas/" || exit 1
sed -i 's/^        _extension.enable();/        _extension.enable(); _testHarness();/' "$EXT/extension.js"
grep -q '_testHarness();' "$EXT/extension.js" || { echo "não achei '_extension.enable();' em extension.js"; exit 1; }
cat "$HARNESS" >> "$EXT/extension.js"
rm -f "$WORK"/shots/*.png

# GGC_GLASS=1: instala também a glass-theme no layout real (sem GSETTINGS_SCHEMA_DIR) e
# isola o dconf e o estado em $WORK, para o harness poder gravar chaves sem tocar no real.
GLASS=${GGC_GLASS_DIR:-$REPO/../glass-theme}/extension
if [ "${GGC_GLASS:-}" = 1 ]; then
    GEXT=$WORK/share/gnome-shell/extensions/glass-theme@luancomputacao
    rm -rf "$GEXT" "$WORK/cfg" "$WORK/state"; mkdir -p "$GEXT" "$WORK/cfg" "$WORK/state"
    cp -r "$GLASS"/. "$GEXT/" && glib-compile-schemas "$GEXT/schemas/" || exit 1
    export XDG_CONFIG_HOME=$WORK/cfg XDG_STATE_HOME=$WORK/state
    BOOT="gsettings set org.gnome.shell enabled-extensions \"['$UUID', 'glass-theme@luancomputacao']\"; exec"
fi

# 2. Shell aninhado (XDG_DATA_HOME faz ele carregar a cópia de teste).
LOG=$WORK/shell.log
set -m  # grupo de processos próprio: o trap encerra também o que o barramento de teste ativou
GIO_USE_VFS=local GVFS_DISABLE_FUSE=1 XDG_DATA_HOME=$WORK/share MUTTER_DEBUG_DUMMY_MODE_SPECS=$SIZE GGC_WORK=$WORK \
    dbus-run-session -- bash -c "${BOOT:-exec} gnome-shell --nested --wayland" > "$LOG" 2>&1 < /dev/null &
SPID=$!
set +m
trap 'kill -- -$SPID 2>/dev/null' EXIT INT TERM

# 3. Uma captura por marcador, até GGC-DONE (ou 90 s).
WID=; n=0
for _ in $(seq 900); do
    mapfile -t names < <(grep -o 'GGC-SHOT [A-Za-z0-9_.-]*' "$LOG" | cut -d' ' -f2)
    while [ $n -lt ${#names[@]} ]; do
        [ -n "$WID" ] || WID=$(xwininfo -root -tree | grep -E " ${SIZE}\+" | grep -v 'has no name' | head -1 | awk '{print $1}')
        import -window "$WID" "$WORK/shots/${names[$n]}.png"
        n=$((n + 1))
    done
    grep -q 'GGC-DONE' "$LOG" && break
    sleep 0.1
done
grep -q 'GGC-DONE' "$LOG" || echo "AVISO: o harness não terminou (sem GGC-DONE em 90 s)"

grep -oE '(GGC-|JS ERROR|JS WARNING).*' "$LOG"
grep -E 'CRITICAL|WARNING' "$LOG" | grep -E 'cp-|gnome-gui-control' | head -5
echo "capturas: $(ls "$WORK"/shots/ 2>/dev/null | tr '\n' ' ')"
