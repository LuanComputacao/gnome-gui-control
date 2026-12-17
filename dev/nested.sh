#!/bin/bash
# Roda o código atual da extensão num GNOME Shell aninhado, com um harness que
# dirige a paleta, e captura a tela a cada "GGC-SHOT <nome>" que o harness logar.
#
# uso: dev/nested.sh dev/harness/<nome>.js
# saída: $GGC_WORK/shots/<nome>.png (padrão /tmp/ggc-test) e as linhas GGC-* do log
#
# Padrão: Shell headless num monitor virtual (GPU quando há). Nenhuma janela aparece, nada toma o mouse
# ou o teclado do usuário, e o próprio Shell grava as capturas (Shell.Screenshot).
# GGC_ON_SCREEN=1: janela aninhada na sessão X11 atual, para assistir; a captura usa "import".
# Sem GGC_GLASS=1, a extensão precisa estar habilitada no dconf do usuário: o shell de teste lê o dconf real.
set -u
. "$(dirname "$0")/lib.sh"
HARNESS=${1:?uso: dev/nested.sh dev/harness/<nome>.js}
need gnome-shell dbus-run-session glib-compile-schemas ${GGC_ON_SCREEN:+xwininfo import}
make_backgrounds

# 1. Cópia de teste: o repo atual + o harness chamado logo depois do enable().
mkdir -p "$EXT/schemas" "$WORK/shots"
cp "$REPO"/{metadata.json,extension.js,commands.js,themes.js,liquid.js,updater.js,prefs.js,stylesheet.css} "$EXT/"
cp "$REPO"/schemas/*.xml "$EXT/schemas/" && glib-compile-schemas "$EXT/schemas/" || exit 1
sed -i 's/^        _extension.enable();/        _extension.enable(); _testHarness();/' "$EXT/extension.js"
grep -q '_testHarness();' "$EXT/extension.js" || { echo "não achei '_extension.enable();' em extension.js"; exit 1; }
# Cada log('GGC-SHOT x') do harness vira _ggcShot(...): loga e, no headless, o Shell grava a tela.
sed -E "s/\blog\(([\x27\`])GGC-SHOT /_ggcShot(\1GGC-SHOT /g" "$HARNESS" >> "$EXT/extension.js"
[ "$(grep -c 'GGC-SHOT ' "$HARNESS")" = "$(grep -c '_ggcShot(.GGC-SHOT ' "$EXT/extension.js")" ] || { echo "nem todo GGC-SHOT virou _ggcShot"; exit 1; }
cat "$REPO/dev/harness/shot.js" >> "$EXT/extension.js"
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
if [ -n "${GGC_ON_SCREEN:-}" ]; then MODE='--nested --wayland' SHOTS=
else MODE="--headless --wayland --virtual-monitor $SIZE" SHOTS=$WORK/shots; fi
set -m  # grupo de processos próprio: o trap encerra também o que o barramento de teste ativou
GIO_USE_VFS=local GVFS_DISABLE_FUSE=1 XDG_DATA_HOME=$WORK/share MUTTER_DEBUG_DUMMY_MODE_SPECS=$SIZE GGC_WORK=$WORK \
    GGC_SHOT_DIR=$SHOTS \
    dbus-run-session -- bash -c "${BOOT:-exec} gnome-shell $MODE" > "$LOG" 2>&1 < /dev/null &
SPID=$!
set +m
# espera o grupo inteiro sair (o Shell leva um instante para fechar); depois de 5 s, SIGKILL
trap 'kill -- -$SPID 2>/dev/null; for _ in $(seq 50); do kill -0 -- -$SPID 2>/dev/null || break; sleep 0.1; done; kill -9 -- -$SPID 2>/dev/null' EXIT INT TERM

# 3. Uma captura por marcador, até GGC-DONE (ou 90 s).
WID=; n=0
for _ in $(seq 900); do
    mapfile -t names < <(grep -o 'GGC-SHOT [A-Za-z0-9_.-]*' "$LOG" | cut -d' ' -f2)
    while [ -n "${GGC_ON_SCREEN:-}" ] && [ $n -lt ${#names[@]} ]; do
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
