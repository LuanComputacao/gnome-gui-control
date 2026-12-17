# Caminhos comuns dos scripts de dev/ (carregado com ".", não executado).
REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
WORK=${GGC_WORK:-/tmp/ggc-test}   # tudo que é gerado fica aqui, fora do repo
UUID=gnome-gui-control@luancomputacao
EXT=$WORK/share/gnome-shell/extensions/$UUID
SIZE=1344x756                     # monitor do shell aninhado

need() {
    for bin in "$@"; do
        command -v "$bin" >/dev/null || { echo "falta o programa: $bin" >&2; exit 1; }
    done
}

# Fundos desfocados (claro e escuro) usados atrás da paleta nas capturas.
make_backgrounds() {
    need convert
    mkdir -p "$WORK"
    [ -f "$WORK/bg-dark.png" ] || convert -size $SIZE xc:'#11111b' \
        -fill '#94e2d5' -draw 'ellipse 230,260 330,110 0,360' \
        -fill '#cba6f7' -draw 'ellipse 690,430 430,120 0,360' \
        -fill '#f5c2e7' -draw 'ellipse 1120,300 300,120 0,360' \
        -fill '#89b4fa' -draw 'ellipse 420,640 280,80 0,360' \
        -fill '#f38ba8' -draw 'ellipse 1000,620 220,70 0,360' \
        -blur 0x80 -modulate 100,120 "$WORK/bg-dark.png"
    [ -f "$WORK/bg-light.png" ] || convert -size $SIZE xc:'#eff1f5' \
        -fill '#89b4fa' -draw 'ellipse 230,250 330,120 0,360' \
        -fill '#f5c2e7' -draw 'ellipse 1120,320 320,130 0,360' \
        -fill '#cba6f7' -draw 'ellipse 690,520 420,110 0,360' \
        -fill '#fab387' -draw 'ellipse 1050,680 260,70 0,360' \
        -blur 0x90 "$WORK/bg-light.png"
}
