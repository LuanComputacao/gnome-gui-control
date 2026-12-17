#!/bin/bash
# Regenera as imagens da documentação a partir do código atual:
#   hero-mocha.png, themes-catppuccin.png, themes-macos.png, preferences-preview.png
# uso: dev/docs-images.sh [pasta-de-saída=docs/images]
# Confira as imagens antes de commitar (veja docs/LAYOUT.md).
set -eu
. "$(dirname "$0")/lib.sh"
OUT=${1:-$REPO/docs/images}
need convert montage identify
mkdir -p "$OUT" "$WORK/compose"
S=$WORK/shots; C=$WORK/compose

# 1. Paleta: todos os temas no shell aninhado, sobre fundo claro/escuro.
GGC_THEMES= "$REPO/dev/nested.sh" "$REPO/dev/harness/themes.js" | tee "$C/nested.log"
for id in $(grep -o "id: '[^']*'" "$REPO/themes.js" | cut -d"'" -f2); do
    [ -f "$S/$id.png" ] || { echo "faltou a captura do tema $id"; exit 1; }
done

# 2. Preferências: janela renderizada pelo dev/prefs.sh, sem rolagem.
"$REPO/dev/prefs.sh" "$C/prefs" mocha 700 1060

cd "$C"
# Recorte do painel com 30 px de margem, a partir da posição logada (GGC-PANEL).
read -r PX PY PW PH < <(grep -m1 'GGC-PANEL mocha' nested.log | cut -d' ' -f3-)
CROP=$((PW + 60))x$((PH + 60))+$((PX - 30))+$((PY - 30))
convert -size $((PW + 60))x$((PH + 60)) xc:none -fill white \
    -draw "roundrectangle 0,0 $((PW + 59)),$((PH + 59)) 28,28" mask.png
tile() {
    convert "$S/$1.png" -crop "$CROP" +repage mask.png -alpha off -compose CopyOpacity -composite "tile-$1.png"
}

# hero: a captura Mocha inteira, tapando o cursor do canto com um retalho vizinho.
convert "$S/mocha.png" \( +clone -crop 24x28+26+0 +repage \) -geometry +0+0 -composite "$OUT/hero-mocha.png"

# Grade Catppuccin 3x2 com rótulos, sobre o fundo claro.
for id in latte latte-mauve latte-rose frappe macchiato mocha; do tile $id; done
montage -font Ubuntu-Bold -pointsize 30 -fill '#4c4f69' -background none \
    -label 'Latte' tile-latte.png -label 'Latte Mauve' tile-latte-mauve.png -label 'Latte Rose' tile-latte-rose.png \
    -label 'Frappé' tile-frappe.png -label 'Macchiato' tile-macchiato.png -label 'Mocha' tile-mocha.png \
    -tile 3x2 -geometry 410x216+14+20 grid.png
convert "$WORK/bg-light.png" grid.png -gravity center -composite "$OUT/themes-catppuccin.png"

# Grade macOS 2x2.
for id in macos-light macos-dark macos-graphite-light macos-graphite-dark; do tile $id; done
montage -font Ubuntu-Bold -pointsize 30 -fill '#1d1d1f' -background none \
    -label 'macOS Claro' tile-macos-light.png -label 'macOS Escuro' tile-macos-dark.png \
    -label 'Grafite Claro' tile-macos-graphite-light.png -label 'Grafite Escuro' tile-macos-graphite-dark.png \
    -tile 2x2 -geometry 600x316+24+20 grid-macos.png
convert "$WORK/bg-light.png" -resize 1344x1000! grid-macos.png -gravity center -composite "$OUT/themes-macos.png"

# Preferências: cantos arredondados + sombra, sobre o fundo escuro.
convert prefs.png -resize x700 prefs-scaled.png
W=$(identify -format %w prefs-scaled.png); H=$(identify -format %h prefs-scaled.png)
convert -size ${W}x${H} xc:none -fill white -draw "roundrectangle 0,0 $((W - 1)),$((H - 1)) 14,14" pmask.png
convert prefs-scaled.png pmask.png -alpha off -compose CopyOpacity -composite prefs-round.png
convert prefs-round.png \( +clone -background black -shadow 60x16+0+10 \) +swap -background none -layers merge +repage prefs-shadow.png
convert "$WORK/bg-dark.png" prefs-shadow.png -gravity center -composite "$OUT/preferences-preview.png"

identify "$OUT"/{hero-mocha,themes-catppuccin,themes-macos,preferences-preview}.png | awk '{print $1, $3}'
