# Glass (tema do sistema) — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** criar `../glass-theme`, um fork enxuto do WhiteSur com as 10 variantes da paleta. Ele inclui um comando que aplica e restaura o tema com segurança e uma extensão que aplica o tema no Shell. A paleta `gnome-gui-control` ganha a sincronia com esse tema.

**Architecture:**
- `palettes.json` é a única fonte de cor.
- `tools/palette.py` deriva as cores com contraste garantido e gera o Sass de cada variante.
- `build.sh` compila GTK3, GTK4 e Shell 42/44 para `dist/`.
- `bin/glass-theme` (Python 3, só biblioteca padrão) instala, aplica e restaura, com manifesto de backup.
- A extensão `glass-theme@luancomputacao` carrega o CSS do Shell e chama o comando ao trocar de variante.

**Tech Stack:** SCSS com `sassc` (libsass), Python 3 stdlib, GJS (GNOME Shell 42 a 44, `imports.gi` legado), GTK3/GTK4, dconf/gsettings, Flatpak e ImageMagick/Xvfb nos testes visuais.

**Spec:** `docs/superpowers/specs/2026-12-17-glass-theme-design.md` (neste repositório). Leia a spec inteira antes da sua task.

## Global Constraints

- **Alvo:** GNOME Shell 42, 43 e 44. O Shell 43 usa o CSS do 42.
- **Projetos:**
  - tema: `/home/luancomputacao/workspace/gnome-plugins/glass-theme`;
  - paleta: `/home/luancomputacao/workspace/gnome-plugins/gnome-gui-control`.
- **Ids das 10 variantes**, nesta ordem: `latte`, `latte-mauve`, `latte-rose`, `frappe`, `macchiato`, `mocha`, `macos-light`, `macos-dark`, `macos-graphite-light`, `macos-graphite-dark`.
- **Pastas:** `Glass-Latte`, `Glass-Latte-Mauve`, `Glass-Latte-Rose`, `Glass-Frappe`, `Glass-Macchiato`, `Glass-Mocha`, `Glass-macOS-Light`, `Glass-macOS-Dark`, `Glass-Graphite-Light`, `Glass-Graphite-Dark`.
- **Contraste mínimo:** 4,5:1 para texto/base, `dim_fg`/base e `onAccent`/`selected_bg`. `accent` nunca é alterado.
- **`button-layout` aplicado:** `close,minimize,maximize:appmenu`.
- **Extensão:**
  - UUID `glass-theme@luancomputacao`;
  - schema `org.gnome.shell.extensions.glass-theme`;
  - chaves: `variant` (padrão `macos-dark`), `round-windows` (true), `corner-radius` (12), `clock-right` (true) e `panel-blur` (true).
- **Comando:**
  - `glass-theme install|apply <id>|status|uninstall`;
  - códigos de saída: 0 ok, 1 uso, 2 dependência faltando, 3 variante não instalada ou desconhecida, 4 tema não instalado;
  - manifesto em `$XDG_STATE_HOME/glass-theme/manifest.json` (padrão `~/.local/state/...`).
- **Sem `sudo`, sem instalar pacotes do sistema, sem alterar a configuração de outros apps** (VS Code, Chrome).
- **Testes nunca tocam o sistema real do usuário:** dconf, `~/.themes`, `~/.config/gtk-4.0`, overrides do Flatpak e extensões habilitadas. Use `HOME`/`XDG_*` temporários e um `dbus-run-session` próprio. Um teste que detecta o ambiente real deve abortar.
- **`disable()` da extensão nunca reverte o GTK.**
- **Licença:** manter o aviso MIT do WhiteSur em `COPYING`, acrescentando o nosso. Não usar logo, fontes ou ícones da Apple.
- **Idiomas:** documentação e mensagens para o usuário em português do Brasil (com acentos); identificadores de código em inglês.
- **Commits:** quem commita é o orquestrador (sessão principal), salvo quando a task disser o contrário. Mensagens terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nunca dar push.
- **Pré-requisitos instalados pelo usuário:** `sassc`, `gtk-3-examples`, `gtk-4-examples` (`sudo apt install ...`). Sem eles, a task para e reporta; não contorna instalando pacotes.

---

## Ordem e paralelismo

| Onda | Tasks | Repositório | Observação |
| :--- | :--- | :--- | :--- |
| 1 | Task 1 ‖ Task 7 | glass-theme ‖ gnome-gui-control | Repositórios diferentes, sem conflito |
| 2 | Task 2 | glass-theme | |
| 3 | Task 3 | glass-theme | Precisa do `sassc` |
| 4 | Task 4 ‖ Task 5 | glass-theme (worktrees `phase-2-cli` e `phase-3-shell`) | O orquestrador faz o merge |
| 5 | Task 6 | glass-theme | Cantos (viabilidade) |
| 6 | Task 8 | glass-theme | Docs, CI e v0.1.0 |
| 7 | Task 9 | ambos | Validação na máquina real, **só com autorização do usuário** |

---

### Task 1: Fork do WhiteSur e limpeza (fase 0)

**Files:**
- Create: `glass-theme/` (clone), `glass-theme/UPSTREAM.md`, `glass-theme/docs/specs/2026-12-17-glass-theme-design.md` (cópia da spec)
- Modify: `glass-theme/COPYING`, `glass-theme/README.md`
- Delete: tudo o que a seção 4.1 da spec manda remover

**Interfaces:**
- Produces: repositório em `master` com o remote `upstream` = WhiteSur e sem `origin`. Árvore mínima:
  - `COPYING`, `UPSTREAM.md` e `README.md`;
  - `src/sass/{_colors.scss,_colors-palette.scss,_variables.scss,_theme-options.scss,_gtk-base.scss,gtk/,gnome-shell/}`;
  - `src/main/{gtk-3.0,gtk-4.0,gnome-shell}`;
  - `src/assets/{gtk,gnome-shell}`;
  - `other/dash-to-dock`.

- [ ] **Step 1: Clonar com histórico**

```bash
cd /home/luancomputacao/workspace/gnome-plugins
git clone https://github.com/vinceliuice/WhiteSur-gtk-theme glass-theme
cd glass-theme
git remote rename origin upstream
git log -1 --format='%H %cd' > /tmp/glass-upstream-commit.txt
```
Esperado: um clone de ~140 MB, branch `master`.

- [ ] **Step 2: Remover o que está fora do escopo** (um commit por grupo, mensagens em inglês no formato `chore: remove <o quê> (out of scope)`)

Remover:
- `release/`, `src/main/gtk-2.0`, `src/main/metacity-1`, `src/main/xfwm4`, `src/main/labwc`, `src/main/cinnamon`, `src/sass/cinnamon`;
- `src/assets/{gtk-2.0,cinnamon,xfwm4,metacity-1,labwc,unity}`;
- `other/{gdm,firefox,plank,zen,gnome-theme-switcher}`;
- `libs/lib-flatpak.sh`;
- `src/sass/gnome-shell/{_widgets-3-28.scss,_widgets-40-0.scss,_widgets-46-0.scss,_widgets-47-0.scss,_widgets-48-0.scss,_extensions-3-28.scss,_extensions-46-0.scss}` e as pastas `widgets-3-28`, `widgets-40-0`, `widgets-46-0`, `widgets-47-0`, `widgets-48-0` e `extensions-3-28`.

**Manter** `_extensions-40-0.scss` e `extensions-40-0/`: o WhiteSur os usa para os Shell 42 e 44. Antes de apagar, confirme com `grep -rn "extensions-40-0\|widgets-42-0\|widgets-44-0" src/` que 42/44 não importam nada removido. Se importarem, mantenha o arquivo importado e anote no relatório.

- [ ] **Step 3: Remover o instalador antigo e os assets PNG sem uso**

Remova `install.sh`, `tweaks.sh`, `libs/`, `parse-sass.sh`, `make-release.sh` e `clean-git.sh`: o build e o comando novos substituem tudo. Em `src/assets/gtk/windows-assets/` remova as variantes `-alt`, `-small`, `-nord` e `titlebutton-alt*`. Os PNG restantes saem na Task 3; não os remova agora.

- [ ] **Step 4: COPYING, UPSTREAM.md, README e spec**

Em `COPYING`, mantenha o texto MIT do WhiteSur intacto e acrescente no topo:
```
Glass theme — Copyright (c) 2026 LuanComputacao
Based on WhiteSur-gtk-theme — Copyright (c) 2021 WhiteSur Developers (MIT, below)
```
`UPSTREAM.md` (em português) traz:
- o commit e a data de `/tmp/glass-upstream-commit.txt`;
- como buscar correções: `git fetch upstream && git log --oneline <commit>..upstream/master -- src/sass/gtk src/sass/gnome-shell/_widgets-42-0.scss src/sass/gnome-shell/_widgets-44-0.scss`, seguido de cherry-pick manual;
- a lista do que foi removido e por quê, apontando para a spec.

Substitua o `README.md` por um provisório de 10 a 20 linhas: o que é, o estado ("em construção"), o crédito ao WhiteSur e um link para `docs/specs/`. Copie a spec para `docs/specs/2026-12-17-glass-theme-design.md`.

- [ ] **Step 5: Verificar e commitar**

```bash
git status --short          # limpo depois dos commits
du -sh --exclude=.git .     # bem menor que o original
grep -rln "gtk-2.0\|cinnamon\|xfwm4\|firefox" --include=*.scss src | head   # só referências inofensivas
```
Commit final: `chore: add fork notices, UPSTREAM.md and design spec`. **Esta task commita no repositório novo** (é a única exceção à regra de commits).

---

### Task 2: Paletas e derivação de cores (fase 1a)

**Files:**
- Create: `glass-theme/palettes.json`, `glass-theme/tools/palette.py`, `glass-theme/tests/test_palette.py`

**Interfaces:**
- Produces `tools/palette.py`, executável e importável:
  - `load() -> list[dict]`: lê `palettes.json` ao lado da pasta `tools/`;
  - `contrast(hex_a, hex_b) -> float`: razão WCAG 2.x;
  - `derive(variant: dict) -> dict`: devolve as cores do variant mais `selected_bg` e `dim_fg`, em hex minúsculo `#rrggbb`;
  - `scss(variant) -> str`: conteúdo de `_palette.scss`;
  - CLI: `palette.py ids`, `palette.py get <id> <campo>`, `palette.py scss <id>`, `palette.py json <id>` (imprime o `derive()` em JSON).

- [ ] **Step 1: `palettes.json`**

```json
{
  "variants": [
    {"id": "latte", "dir": "Glass-Latte", "label": "Catppuccin Latte (Claro · Blue)", "mode": "light", "base": "#eff1f5", "mantle": "#e6e9ef", "crust": "#dce0e8", "text": "#4c4f69", "subtext": "#6c6f85", "accent": "#1e66f5", "onAccent": "#ffffff"},
    {"id": "latte-mauve", "dir": "Glass-Latte-Mauve", "label": "Catppuccin Latte Mauve (Claro · Mauve)", "mode": "light", "base": "#eff1f5", "mantle": "#e6e9ef", "crust": "#dce0e8", "text": "#4c4f69", "subtext": "#6c6f85", "accent": "#8839ef", "onAccent": "#ffffff"},
    {"id": "latte-rose", "dir": "Glass-Latte-Rose", "label": "Catppuccin Latte Rose (Claro · Rose)", "mode": "light", "base": "#eff1f5", "mantle": "#e6e9ef", "crust": "#dce0e8", "text": "#4c4f69", "subtext": "#6c6f85", "accent": "#ea76cb", "onAccent": "#1e1e2e"},
    {"id": "frappe", "dir": "Glass-Frappe", "label": "Catppuccin Frappé (Escuro · Suave)", "mode": "dark", "base": "#303446", "mantle": "#292c3c", "crust": "#232634", "text": "#c6d0f5", "subtext": "#a5adce", "accent": "#8caaee", "onAccent": "#303446"},
    {"id": "macchiato", "dir": "Glass-Macchiato", "label": "Catppuccin Macchiato (Escuro · Equilibrado)", "mode": "dark", "base": "#24273a", "mantle": "#1e2030", "crust": "#181926", "text": "#cad3f5", "subtext": "#a5adcb", "accent": "#b7bdf8", "onAccent": "#24273a"},
    {"id": "mocha", "dir": "Glass-Mocha", "label": "Catppuccin Mocha (Escuro · Profundo)", "mode": "dark", "base": "#1e1e2e", "mantle": "#181825", "crust": "#11111b", "text": "#cdd6f4", "subtext": "#a6adc8", "accent": "#cba6f7", "onAccent": "#1e1e2e"},
    {"id": "macos-light", "dir": "Glass-macOS-Light", "label": "macOS Claro (Azul)", "mode": "light", "base": "#f2f2f7", "mantle": "#e5e5ea", "crust": "#d1d1d6", "text": "#1d1d1f", "subtext": "#6e6e73", "accent": "#007aff", "onAccent": "#ffffff"},
    {"id": "macos-dark", "dir": "Glass-macOS-Dark", "label": "macOS Escuro (Azul)", "mode": "dark", "base": "#2c2c2e", "mantle": "#1c1c1e", "crust": "#000000", "text": "#f5f5f7", "subtext": "#98989d", "accent": "#0a84ff", "onAccent": "#ffffff"},
    {"id": "macos-graphite-light", "dir": "Glass-Graphite-Light", "label": "macOS Claro (Grafite)", "mode": "light", "base": "#f2f2f7", "mantle": "#e5e5ea", "crust": "#d1d1d6", "text": "#1d1d1f", "subtext": "#6e6e73", "accent": "#6e6e73", "onAccent": "#ffffff"},
    {"id": "macos-graphite-dark", "dir": "Glass-Graphite-Dark", "label": "macOS Escuro (Grafite)", "mode": "dark", "base": "#2c2c2e", "mantle": "#1c1c1e", "crust": "#000000", "text": "#f5f5f7", "subtext": "#98989d", "accent": "#636366", "onAccent": "#ffffff"}
  ]
}
```

- [ ] **Step 2: Escrever o teste (falha primeiro)** — `tests/test_palette.py`

```python
import json, re, subprocess, sys, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import palette  # noqa: E402

IDS = ['latte', 'latte-mauve', 'latte-rose', 'frappe', 'macchiato', 'mocha',
       'macos-light', 'macos-dark', 'macos-graphite-light', 'macos-graphite-dark']
HEX = re.compile(r'^#[0-9a-f]{6}$')


class PaletteTest(unittest.TestCase):
    def test_ids_and_fields(self):
        variants = palette.load()
        self.assertEqual([v['id'] for v in variants], IDS)
        for v in variants:
            self.assertIn(v['mode'], ('light', 'dark'))
            for key in ('base', 'mantle', 'crust', 'text', 'subtext', 'accent', 'onAccent'):
                self.assertRegex(v[key].lower(), HEX, f"{v['id']}.{key}")

    def test_contrast_known_values(self):
        self.assertAlmostEqual(palette.contrast('#ffffff', '#000000'), 21.0, places=2)
        self.assertAlmostEqual(palette.contrast('#ffffff', '#007aff'), 4.02, places=2)

    def test_derived_colors_meet_aa(self):
        for v in palette.load():
            d = palette.derive(v)
            self.assertGreaterEqual(palette.contrast(d['text'], d['base']), 4.5, v['id'])
            self.assertGreaterEqual(palette.contrast(d['dim_fg'], d['base']), 4.5, v['id'])
            self.assertGreaterEqual(palette.contrast(d['onAccent'], d['selected_bg']), 4.5, v['id'])
            self.assertEqual(d['accent'], v['accent'].lower(), 'accent must never change')

    def test_only_failing_colors_are_adjusted(self):
        by_id = {v['id']: palette.derive(v) for v in palette.load()}
        self.assertEqual(by_id['mocha']['selected_bg'], '#cba6f7')        # 8.07, untouched
        self.assertNotEqual(by_id['macos-light']['selected_bg'], '#007aff')  # 4.02, darkened
        self.assertNotEqual(by_id['latte']['dim_fg'], '#6c6f85')          # 4.37, strengthened
        self.assertEqual(by_id['frappe']['dim_fg'], '#a5adce')            # 5.55, untouched

    def test_scss_and_cli(self):
        text = palette.scss(palette.load()[7])
        self.assertIn("$variant: 'dark';", text)
        for var in ('$glass_base', '$glass_selected_bg', '$glass_dim_fg', '$glass_on_accent'):
            self.assertIn(var, text)
        out = subprocess.run([sys.executable, str(ROOT / 'tools/palette.py'), 'json', 'macos-light'],
                             capture_output=True, text=True, check=True).stdout
        self.assertGreaterEqual(palette.contrast('#ffffff', json.loads(out)['selected_bg']), 4.5)


if __name__ == '__main__':
    unittest.main()
```

Run: `cd glass-theme && python3 -m unittest tests/test_palette.py -v`
Esperado: FALHA (`ModuleNotFoundError: palette`).

- [ ] **Step 3: Implementar `tools/palette.py`**

Regras de `derive()`:
- **`selected_bg`:** parte de `accent`. Se `contrast(onAccent, accent) < 4.5`, mistura `accent` com preto (quando `onAccent` é claro, luminância > 0,5) ou com branco (caso contrário), em passos de 1%, até chegar a 4,5.
- **`dim_fg`:** parte de `subtext`. Se `contrast(subtext, base) < 4.5`, mistura `subtext` em direção a `text`, em passos de 5%, até chegar a 4,5.

`scss(v)` gera:
```scss
// Gerado por tools/palette.py a partir de palettes.json. Não edite.
$variant: 'light';
$glass_base: #eff1f5;
$glass_mantle: #e6e9ef;
$glass_crust: #dce0e8;
$glass_text: #4c4f69;
$glass_subtext: #6c6f85;
$glass_dim_fg: #...;
$glass_accent: #1e66f5;
$glass_on_accent: #ffffff;
$glass_selected_bg: #...;
```
O CLI usa `argparse`; em id desconhecido, sai com 3 e a mensagem `variante desconhecida: <id>`.

- [ ] **Step 4: Rodar os testes**

Run: `python3 -m unittest tests/test_palette.py -v` → todos PASS.

- [ ] **Step 5: Reportar ao orquestrador** (que commita: `feat: add palettes and contrast-safe color derivation`)

---

### Task 3: Build GTK3/GTK4 a partir das paletas (fase 1b)

**Files:**
- Create: `glass-theme/build.sh`, `glass-theme/src/main/gtk-3.0/gtk.scss`, `glass-theme/src/main/gtk-4.0/gtk.scss`, `glass-theme/src/sass/_glass-options.scss`, `glass-theme/tests/build.sh`, `glass-theme/tests/gtk-shots.sh`, `glass-theme/src/assets/gtk/titlebutton/*.svg`
- Modify: `glass-theme/src/sass/_colors.scss`, `glass-theme/src/sass/gtk/_drawing-3.0.scss`, `_common-3.0.scss`, `_common-4.0.scss`, `_drawing-4.0.scss` (onde houver sliders, combobox e titlebuttons)
- Delete: `src/main/gtk-3.0/gtk-{Light,Dark}.scss`, `src/main/gtk-4.0/gtk-{Light,Dark}.scss`, os `gtk.gresource.xml` e `make_gresource_xml.sh` dessas pastas, os imports `*-temp` e os PNG de `src/assets/gtk/` que deixarem de ser referenciados

**Interfaces:**
- Consumes: `tools/palette.py` (`ids`, `get <id> dir`, `scss <id>`, `json <id>`).
- Produces:
  - `./build.sh [ids...]` (sem argumentos, gera todas). Para cada variante cria `dist/<dir>/`:
    - `index.theme`;
    - `gtk-3.0/gtk.css` e `gtk-3.0/assets/`;
    - `gtk-4.0/gtk.css` e `gtk-4.0/assets/`;
    - `colors.json` (saída de `palette.py json`).
  - Arquivos temporários ficam em `build/<id>/` (ignorado no git), **nunca** em `src/`.
  - `SASSC` pode ser sobrescrito por variável de ambiente (padrão `sassc`). Sem `sassc`, sai com 2 e a mensagem `falta o sassc: sudo apt install sassc`.

- [ ] **Step 1: Escrever `tests/build.sh` (falha primeiro)**

```bash
#!/bin/bash
# Compila todas as variantes e confere a saída. Sai != 0 na primeira falha.
set -euo pipefail
cd "$(dirname "$0")/.."
./build.sh
fail() { echo "FALHOU: $*" >&2; exit 1; }
for id in $(python3 tools/palette.py ids); do
  dir=dist/$(python3 tools/palette.py get "$id" dir)
  for f in index.theme gtk-3.0/gtk.css gtk-4.0/gtk.css colors.json; do
    [ -s "$dir/$f" ] || fail "$id: falta $f"
  done
  # Todo url() relativo do CSS gerado precisa existir em dist/.
  for css in "$dir"/gtk-3.0/gtk.css "$dir"/gtk-4.0/gtk.css; do
    grep -o 'url("[^"]*")' "$css" | sed 's/url("\(.*\)")/\1/' | grep -v '^file:\|^resource:' | sort -u |
      while read -r rel; do [ -e "$(dirname "$css")/$rel" ] || fail "$id: $css aponta para $rel, que não existe"; done
  done
  # Nenhuma imagem pode depender da cor de destaque: só SVG nos assets.
  if find "$dir" -name '*.png' | grep -q .; then fail "$id: há PNG em $dir"; fi
  # A cor da seleção derivada precisa estar no CSS.
  sel=$(python3 -c "import json,sys;print(json.load(open('$dir/colors.json'))['selected_bg'])")
  grep -qi "$sel" "$dir/gtk-3.0/gtk.css" || fail "$id: selected_bg $sel ausente do gtk-3.0"
done
python3 -m unittest tests/test_palette.py
echo "build ok: $(python3 tools/palette.py ids | wc -l) variantes"
```
Run: `bash tests/build.sh` → FALHA (`./build.sh: No such file`).

- [ ] **Step 2: Fixar as opções e criar as entradas únicas**

- **`src/sass/_glass-options.scss`** substitui `_theme-options-temp` e `_gtk-base-temp`, com valores fixos: `$laptop: 'false'`, `$trans: 'false'`, `$theme: 'default'`, `$scheme: 'standard'`, `$gnome_version: 'new'`, `$accent_type: 'default'`, `$darker: 'false'`, `$max_window_style: 'square'`, `$monterey: 'false'` e as demais opções nos valores padrão de `_theme-options.scss`.
- **Remova** as variáveis `$scheme` (Nord), `$darker`, `$monterey` e `$trans` onde for seguro. Onde não for, deixe o valor fixo.
- **Entradas:** `src/main/gtk-3.0/gtk.scss` e `src/main/gtk-4.0/gtk.scss` importam `'palette'` (gerado, contém `$variant`), depois `glass-options` e então a mesma sequência dos antigos `gtk-Dark.scss` (`variables`, `colors`, `gtk/drawing-3.0` etc.).

- [ ] **Step 3: Mapear as cores do WhiteSur para a paleta** em `src/sass/_colors.scss`

Leia `_colors.scss` inteiro. Troque os valores fixos e os blocos `@if $theme == ...` e `@if $scheme == 'nord'` por:

| Variável WhiteSur | Valor novo |
| :--- | :--- |
| `$base_color` | `$glass_base` |
| `$bg_color` | `$glass_base` |
| `$text_color`, `$fg_color` | `$glass_text` |
| `$alt_fg_color` | `mix($glass_text, $glass_dim_fg, 50%)` |
| `$hint_fg_color` | `$glass_dim_fg` |
| `$selected_bg_color` | `$glass_selected_bg` |
| `$selected_fg_color` | `$glass_on_accent` |
| `$primary_color`, `$progress_color`, `$suggested_color` | `$glass_accent` |
| `$header_bg` | `$glass_mantle` |
| `$header_fg` | `$glass_text` |
| `$solid_borders_color` | `mix($glass_crust, $glass_base, 60%)` |
| `$link_color` | `$glass_accent` |
| `$dark_header_bg` | `$glass_mantle` |
| barra lateral (`$sidebar_bg` ou equivalente) | `$glass_mantle` |

`$warning_color`, `$error_color`, `$success_color` e `$destructive_color` ficam com os valores fixos do WhiteSur (`$theme_color_orange/red/green`). Remova `_colors-palette.scss` das listas de cor de destaque, deixando só essas quatro. Depois do mapeamento, `grep -n "theme_color_\|nord" src/sass/_colors.scss` só pode listar essas quatro.

- [ ] **Step 4: Trocar as imagens dependentes de cor por CSS e SVG**

- **Sliders** (`slider-*.png`): em `_common-3.0.scss` e `_common-4.0.scss`, desenhe o `slider` com `background-color` (claro: `#ffffff`; escuro: `mix(white, $glass_base, 85%)`), `border-radius: 100%`, `min-width`/`min-height` de 20px, `border: 1px solid $solid_borders_color` e `box-shadow: 0 1px 2px rgba(0,0,0,.2)`. Hover, active e insensitive usam `$selected_bg_color` na borda. Apague as regras `-gtk-scaled(url(...slider...))`.
- **Setas de combobox:** troque `url("assets/combobox-arrow*.png")` por `-gtk-icontheme("pan-down-symbolic")`.
- **Botões semáforo:** crie `src/assets/gtk/titlebutton/{close,minimize,maximize,restore}-symbolic.svg`, só com o glifo (× − + ⤢), 16×16, `fill:#000` com opacidade 0,5.
  - CSS em GTK3 e GTK4: `headerbar button.titlebutton` com 14px, `border-radius: 100%` e fundo fixo: close `#ff5f57`, minimize `#febc2e`, maximize/restore `#28c840`.
  - O glifo aparece no `:hover` do `headerbar` via `background-image`.
  - Em `:backdrop` os botões ficam `rgba(128,128,128,.35)`.
  - Remova as regras que apontavam para `windows-assets/titlebutton-*.png`.
- **Demais URLs de PNG** que sobrarem, por exemplo em `sidebar-assets` e `thumbnails`: troque por CSS ou SVG equivalente, ou remova a regra se for decorativa. O `tests/build.sh` garante zero PNG.

Depois apague os PNG não referenciados: `git rm` em `src/assets/gtk/**/*.png` e nos scripts `render-*.sh`.

- [ ] **Step 5: Escrever `build.sh`**

```bash
#!/bin/bash
# Gera dist/<pasta>/ para cada variante de palettes.json (todas, ou só as dadas).
# uso: ./build.sh [ids...]
set -euo pipefail
cd "$(dirname "$0")"
SASSC=${SASSC:-sassc}
command -v "$SASSC" >/dev/null || { echo "falta o sassc: sudo apt install sassc" >&2; exit 2; }
ids=("$@"); [ ${#ids[@]} -gt 0 ] || mapfile -t ids < <(python3 tools/palette.py ids)
for id in "${ids[@]}"; do
  dir=dist/$(python3 tools/palette.py get "$id" dir)
  tmp=build/$id
  rm -rf "$dir" "$tmp"; mkdir -p "$dir"/gtk-3.0 "$dir"/gtk-4.0 "$tmp"
  python3 tools/palette.py scss "$id" > "$tmp/_palette.scss"
  python3 tools/palette.py json "$id" > "$dir/colors.json"
  for gtk in gtk-3.0 gtk-4.0; do
    "$SASSC" -t expanded -I "$tmp" -I src/sass "src/main/$gtk/gtk.scss" "$dir/$gtk/gtk.css" ||
      { echo "erro do sassc em $id ($gtk)" >&2; exit 1; }
    mkdir -p "$dir/$gtk/assets"
    cp -r src/assets/gtk/scalable "$dir/$gtk/assets/"
    cp src/assets/gtk/titlebutton/*.svg "$dir/$gtk/assets/"
  done
  label=$(python3 tools/palette.py get "$id" label)
  printf '[Desktop Entry]\nType=X-GNOME-Metatheme\nName=%s\nComment=Glass — %s\nEncoding=UTF-8\n\n[X-GNOME-Metatheme]\nGtkTheme=%s\nMetacityTheme=%s\nButtonLayout=close,minimize,maximize:appmenu\n' \
    "$(basename "$dir")" "$label" "$(basename "$dir")" "$(basename "$dir")" > "$dir/index.theme"
done
echo "dist: ${#ids[@]} variante(s)"
```
Ajuste a cópia de assets ao que o CSS realmente referencia (o teste de `url()` vai apontar o que falta). Adicione `build/` e `dist/` ao `.gitignore`.

- [ ] **Step 6: Rodar até passar**

Run: `bash tests/build.sh` → `build ok: 10 variantes`. Corrija cada falha na causa, nunca relaxando o teste.

- [ ] **Step 7: Capturas visuais** — `tests/gtk-shots.sh`

```bash
#!/bin/bash
# Captura gtk3-widget-factory e gtk4-widget-factory de cada variante (Xvfb).
# uso: tests/gtk-shots.sh [saída=/tmp/glass-shots]
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=${1:-/tmp/glass-shots}; mkdir -p "$OUT"
for b in gtk3-widget-factory gtk4-widget-factory xvfb-run import; do command -v $b >/dev/null || { echo "falta: $b (gtk-3-examples, gtk-4-examples, imagemagick)"; exit 2; }; done
TMPDATA=$(mktemp -d); mkdir -p "$TMPDATA/themes"; ln -s "$PWD"/dist/* "$TMPDATA/themes/"
for id in $(python3 tools/palette.py ids); do
  dir=$(python3 tools/palette.py get "$id" dir)
  for app in gtk3-widget-factory gtk4-widget-factory; do
    XDG_DATA_HOME=$TMPDATA GTK_THEME=$dir GSETTINGS_BACKEND=memory xvfb-run -a -s "-screen 0 1400x900x24" \
      bash -c "$app & sleep 3; import -window root '$OUT/$id-$app.png'; kill %1" >/dev/null 2>&1
  done
done
rm -rf "$TMPDATA"; ls "$OUT"
```
Run: `bash tests/gtk-shots.sh`. Confira pelo menos `macos-light`, `macos-dark`, `latte` e `mocha` nas duas versões do GTK, nesta ordem:
1. botões semáforo redondos e coloridos;
2. sliders redondos;
3. seleção com texto legível;
4. sem quadrados rosa ou pretos de imagem faltando.

- [ ] **Step 8: Reportar** com o caminho das capturas e a lista de arquivos removidos e alterados. O orquestrador revisa as imagens e commita: `feat: build GTK3/GTK4 for the 10 palette variants`.

---

### Task 4: Comando `glass-theme` com backup e restauração (fase 2)

Trabalhe na worktree `/home/luancomputacao/workspace/gnome-plugins/glass-theme-wt/cli` (branch `phase-2-cli`), criada pelo orquestrador. Não edite `build.sh`, `src/` nem `extension/`.

**Files:**
- Create: `bin/glass-theme` (Python 3 stdlib, executável), `tests/test_cli.py`, `tests/run-cli-tests.sh`

**Interfaces:**
- Consumes: `palettes.json` (campos `id`, `dir`, `mode`) e `dist/<dir>/` (Task 3).
- Produces:
  - **comandos e saídas:** conforme as Global Constraints;
  - **localização das paletas:** `$GLASS_THEME_PALETTES`, senão `<pasta do script>/../palettes.json`, senão `$XDG_DATA_HOME/glass-theme/palettes.json`;
  - **localização do dist:** `$GLASS_THEME_DIST`, senão `<pasta do script>/../dist` (rodando do repositório);
  - **`install`:**
    - copia `dist/*` para `$HOME/.themes/`;
    - copia a si mesmo para `$HOME/.local/bin/glass-theme`;
    - copia `palettes.json` para `$XDG_DATA_HOME/glass-theme/`;
    - se existir `<repo>/extension/`, copia para `$XDG_DATA_HOME/gnome-shell/extensions/glass-theme@luancomputacao/` e roda `glib-compile-schemas` no `schemas/` dela;
  - **`status`:** imprime linhas `chave: valor`, entre elas `variante aplicada: <id|nenhuma>` e `instalado: sim|não`.

Manifesto (`$XDG_STATE_HOME/glass-theme/manifest.json`):
```json
{
  "version": 1,
  "applied": "macos-dark",
  "dconf": {"/org/gnome/desktop/interface/gtk-theme": "'Pop-dark'", "/org/gnome/desktop/interface/color-scheme": null, "/org/gnome/desktop/wm/preferences/button-layout": "'appmenu:minimize,maximize,close'"},
  "moved": [{"from": "~/.config/gtk-4.0/gtk.css", "to": "~/.local/state/glass-theme/backup/gtk-4.0/gtk.css"}],
  "flatpak_global": {"existed": true, "content": "..."},
  "created": ["~/.themes/Glass-Latte", "~/.local/bin/glass-theme"]
}
```
- `null` em `dconf` significa "não havia valor do usuário": o `uninstall` faz `dconf reset`. Caso contrário, `dconf write` com o texto exato lido por `dconf read`.
- Caminhos absolutos no arquivo real; o `~` acima é ilustrativo.
- `apply` escreve `$XDG_CONFIG_HOME/gtk-4.0/gtk.css` com:
  ```css
  /* Gerenciado por glass-theme. Restaurado por "glass-theme uninstall". */
  @import url("file://<HOME>/.themes/<dir>/gtk-4.0/gtk.css");
  ```
- Flatpak (se `flatpak` existir): `flatpak override --user --filesystem=~/.themes:ro --filesystem=xdg-config/gtk-4.0:ro --env=GTK_THEME=<dir>`.

- [ ] **Step 1: Runner isolado** — `tests/run-cli-tests.sh`

```bash
#!/bin/bash
# Roda tests/test_cli.py num ambiente descartável: HOME, XDG_* e uma sessão D-Bus próprios
# (logo, dconf e Flatpak próprios). Nunca toca o sistema real.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(mktemp -d /tmp/glass-cli-test.XXXXXX)
export HOME=$ROOT/home XDG_CONFIG_HOME=$ROOT/home/.config XDG_DATA_HOME=$ROOT/home/.local/share \
       XDG_STATE_HOME=$ROOT/home/.local/state GLASS_TEST_ROOT=$ROOT
mkdir -p "$XDG_CONFIG_HOME" "$XDG_DATA_HOME" "$XDG_STATE_HOME"
unset DBUS_SESSION_BUS_ADDRESS
dbus-run-session -- python3 -m unittest tests/test_cli.py -v
rm -rf "$ROOT"
```

- [ ] **Step 2: Testes (falham primeiro)** — `tests/test_cli.py`

```python
import hashlib, os, shutil, subprocess, tempfile, unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
CLI = REPO / 'bin' / 'glass-theme'
ROOT = os.environ.get('GLASS_TEST_ROOT', '')
KEYS = ['/org/gnome/desktop/interface/gtk-theme', '/org/gnome/desktop/interface/color-scheme',
        '/org/gnome/desktop/wm/preferences/button-layout']


def setUpModule():
    # Proteção: só roda dentro do runner isolado.
    if not ROOT or not os.environ['HOME'].startswith(ROOT):
        raise RuntimeError('rode via tests/run-cli-tests.sh (ambiente isolado)')


def run(*args, check=True):
    env = dict(os.environ, GLASS_THEME_DIST=str(FAKE_DIST), GLASS_THEME_PALETTES=str(REPO / 'palettes.json'))
    return subprocess.run([str(CLI), *args], capture_output=True, text=True, env=env, check=check)


def dconf(*args):
    return subprocess.run(['dconf', *args], capture_output=True, text=True, check=True).stdout.strip()


def snapshot():
    files = {}
    for p in sorted(Path(os.environ['HOME']).rglob('*')):
        if p.is_file() and 'dconf' not in p.parts:
            files[str(p)] = hashlib.sha256(p.read_bytes()).hexdigest()
        elif p.is_dir():
            files[str(p)] = 'dir'
    return {'dconf': {k: dconf('read', k) for k in KEYS}, 'files': files}


FAKE_DIST = Path(ROOT or tempfile.gettempdir()) / 'dist'


class CliTest(unittest.TestCase):
    def setUp(self):
        for k in KEYS:
            dconf('reset', k)
        shutil.rmtree(FAKE_DIST, ignore_errors=True)
        for d in ('Glass-Latte', 'Glass-macOS-Dark'):
            for gtk in ('gtk-3.0', 'gtk-4.0'):
                (FAKE_DIST / d / gtk).mkdir(parents=True)
                (FAKE_DIST / d / gtk / 'gtk.css').write_text(f'/* {d} {gtk} */\n')
            (FAKE_DIST / d / 'index.theme').write_text('[Desktop Entry]\n')
        # Estado "do usuário" antes de instalar.
        dconf('write', KEYS[0], "'Pop-dark'")
        dconf('write', KEYS[1], "'prefer-dark'")
        gtk4 = Path(os.environ['XDG_CONFIG_HOME']) / 'gtk-4.0'
        gtk4.mkdir(parents=True, exist_ok=True)
        (gtk4 / 'gtk.css').write_text('/* css do usuário */\n')

    def tearDown(self):
        run('uninstall', check=False)

    def test_roundtrip_restores_exact_state(self):
        before = snapshot()
        run('install')
        run('apply', 'macos-dark')
        run('apply', 'latte')
        run('uninstall')
        self.assertEqual(snapshot(), before)

    def test_apply_sets_every_target(self):
        run('install')
        run('apply', 'latte')
        self.assertEqual(dconf('read', KEYS[0]), "'Glass-Latte'")
        self.assertEqual(dconf('read', KEYS[1]), "'default'")
        self.assertEqual(dconf('read', KEYS[2]), "'close,minimize,maximize:appmenu'")
        css = (Path(os.environ['XDG_CONFIG_HOME']) / 'gtk-4.0' / 'gtk.css').read_text()
        self.assertIn('/.themes/Glass-Latte/gtk-4.0/gtk.css', css)
        self.assertIn('variante aplicada: latte', run('status').stdout)

    def test_install_twice_keeps_original_backup(self):
        before = snapshot()
        run('install'); run('apply', 'latte'); run('install'); run('apply', 'macos-dark')
        run('uninstall')
        self.assertEqual(snapshot(), before)

    def test_uninstall_is_repeatable(self):
        run('install'); run('uninstall')
        self.assertEqual(run('uninstall').returncode, 0)

    def test_unknown_variant(self):
        run('install')
        r = run('apply', 'nao-existe', check=False)
        self.assertEqual(r.returncode, 3)
        self.assertIn('nao-existe', r.stderr)

    def test_apply_before_install(self):
        r = run('apply', 'latte', check=False)
        self.assertEqual(r.returncode, 4)
        self.assertIn('install', r.stderr)

    @unittest.skipUnless(shutil.which('flatpak'), 'flatpak ausente')
    def test_flatpak_override_restored(self):
        global_file = Path(os.environ['XDG_DATA_HOME']) / 'flatpak' / 'overrides' / 'global'
        existed = global_file.exists()
        run('install'); run('apply', 'latte')
        self.assertIn('GTK_THEME=Glass-Latte', global_file.read_text())
        run('uninstall')
        self.assertEqual(global_file.exists(), existed)


if __name__ == '__main__':
    unittest.main()
```
Run: `bash tests/run-cli-tests.sh` → FALHA (`bin/glass-theme` não existe).

- [ ] **Step 3: Implementar `bin/glass-theme`**

Funções:
- `paths()`: resolve `HOME` e `XDG_*` com os padrões do XDG.
- `load_variants()`
- `read_manifest()` e `write_manifest()`: escrita atômica (arquivo temporário + `os.replace`).
- `cmd_install()`:
  - checa `dconf` e `gsettings`; se faltarem, sai com 2 e o pacote a instalar;
  - se não houver manifesto, faz o backup;
  - copia os arquivos e registra em `created`.
- `cmd_apply(id)`:
  - id fora de `palettes.json`, ou com a pasta ausente em `~/.themes`, sai com 3;
  - sem manifesto, sai com 4 com a mensagem `rode "glass-theme install" primeiro`.
- `cmd_status()`
- `cmd_uninstall()`:
  - restaura `dconf`, os arquivos movidos e o Flatpak;
  - remove o `created`;
  - apaga o manifesto;
  - sem manifesto, imprime `nada a desinstalar` e sai com 0.

As mensagens para o usuário são em português. Use `gsettings set` no `apply`, que valida o schema, e `dconf read/write/reset` no backup e na restauração.

- [ ] **Step 4: Rodar até passar**

Run: `bash tests/run-cli-tests.sh` → todos PASS (o teste do Flatpak pode dar skip só se o `flatpak` não existir).
Confirme também que o dconf real não mudou: `dconf read /org/gnome/desktop/interface/gtk-theme` deve continuar `'Pop-dark'`.

- [ ] **Step 5: Reportar.** O orquestrador faz o merge de `phase-2-cli` e commita: `feat: add glass-theme command with exact backup and restore`.

---

### Task 5: CSS do Shell 42/44, dock, Pop e a extensão aplicadora (fase 3)

Trabalhe na worktree `/home/luancomputacao/workspace/gnome-plugins/glass-theme-wt/shell` (branch `phase-3-shell`). Não edite `bin/` nem `tests/test_cli.py`.

**Files:**
- Create:
  - `src/main/gnome-shell/gnome-shell-42.scss` e `gnome-shell-44.scss`;
  - `src/sass/gnome-shell/_pop.scss` e `src/sass/gnome-shell/_dock.scss`;
  - `extension/{metadata.json,extension.js,prefs.js,stylesheet.css,schemas/org.gnome.shell.extensions.glass-theme.gschema.xml}`;
  - `tests/nested.sh`, `tests/harness/shell.js`.
- Modify: `build.sh` (acrescentar o Shell), `tests/build.sh` (conferir `gnome-shell/42|44/gnome-shell.css`, `url()` e zero PNG)
- Delete: `src/main/gnome-shell/{_shell-base.scss,gnome-shell-Dark.scss,gnome-shell-Light.scss,gnome-shell-theme.gresource.xml}`

**Interfaces:**
- Consumes: `tools/palette.py` e as variáveis `$glass_*`; a mesma fixação de opções de `_glass-options.scss` (Task 3).
- Produces:
  - `dist/<dir>/gnome-shell/{42,44}/gnome-shell.css` e assets em `dist/<dir>/gnome-shell/{42,44}/assets/`;
  - a extensão, que acha o tema em `$GLASS_THEME_THEMES_DIR`, senão em `~/.themes`, e chama `~/.local/bin/glass-theme apply <id>`, **exceto** se `GLASS_THEME_NO_APPLY=1` (usado nos testes).

- [ ] **Step 1: Entradas do Shell e build**

`gnome-shell-42.scss`:
```scss
$GNOME_SHELL: 42;
@import 'palette';
@import 'glass-options';
@import '../../sass/variables';
@import '../../sass/colors';
@import '../../sass/gnome-shell/drawing';
@import '../../sass/gnome-shell/widgets-42-0';
@import '../../sass/gnome-shell/extensions-40-0';
@import '../../sass/gnome-shell/dock';
@import '../../sass/gnome-shell/pop';
```
`gnome-shell-44.scss` é igual, com `44` e `widgets-44-0`.

No `build.sh`, para cada variante: `sassc ... src/main/gnome-shell/gnome-shell-$v.scss dist/<dir>/gnome-shell/$v/gnome-shell.css` para v em 42 e 44, mais a cópia dos assets referenciados. As imagens do Shell com cor de destaque embutida (toggles, checkboxes, sliders em `src/assets/gnome-shell/`) seguem a regra da Task 3: CSS ou SVG, nunca PNG.

- [ ] **Step 2: Visual macOS no CSS do Shell**
- **Painel:** `#panel` com `background-color: transparentize($glass_base, 0.35)` (o desfoque vem da extensão), altura de 28px e texto `$glass_text`.
- **Menus e popovers:** `border-radius: 14px`, fundo `transparentize($glass_base, 0.08)` e borda 1px `rgba(255,255,255,.12)` no escuro ou `rgba(0,0,0,.08)` no claro.
- **Destaque:** `$glass_selected_bg` com texto `$glass_on_accent`.
- **Configurações rápidas, calendário, notificações e OSD:** cantos 14 a 18px e a mesma superfície.
- **`_dock.scss`** (Dash to Dock e Cosmic Dock, que usa os mesmos seletores `#dashtodockContainer` e `.dash-background`): fundo de vidro, `border-radius: 18px`, padding de 4px (corrige a #1068), ponto de app aberto em `$glass_text` e sem sombra pesada.
- **`_pop.scss`:** sobreposições com especificidade maior que as folhas do `pop-cosmic` (botões Workspaces e Applications da barra), do `cosmic-dock` e da borda de janela ativa do `pop-shell`, para usarem a paleta. Leia as folhas em `/usr/share/gnome-shell/extensions/{pop-cosmic,cosmic-dock,pop-shell}@system76.com/stylesheet*.css` para achar os seletores.

- [ ] **Step 3: A extensão**

- **`metadata.json`:** uuid `glass-theme@luancomputacao`, `shell-version` `["42","43","44"]` e `settings-schema` `org.gnome.shell.extensions.glass-theme`.
- **Schema:** as chaves das Global Constraints, com `variant` em `<choices>` dos 10 ids.
- **`extension.js`** (API legada `imports.gi`, como em `gnome-gui-control/extension.js`):
  - **`enable()`:**
    - resolve a pasta do tema e a versão (`imports.misc.config.PACKAGE_VERSION`: `>= 44` usa 44, senão 42);
    - se `~/.themes/<dir>/gnome-shell/<v>/gnome-shell.css` não existir, mostra `Main.notify('Glass', 'Tema não instalado. Rode: glass-theme install')` e para;
    - guarda `Main.getThemeStylesheet()` e faz `Main.setThemeStylesheet(path); Main.loadTheme()`;
    - com `panel-blur`, aplica `Shell.BlurEffect({mode: Shell.BlurMode.BACKGROUND, sigma: 30, brightness: 0.9})` em `Main.panel`;
    - com `clock-right`, move `Main.panel.statusArea.dateMenu.container` do `_centerBox` para o início do `_rightBox`;
    - se a variante aplicada (lida com `glass-theme status`, ou do manifesto via `GLib.file_get_contents`) for diferente de `variant`, chama `apply`.
  - **`changed::variant`:** `Gio.Subprocess` assíncrono `[~/.local/bin/glass-theme, 'apply', id]`. No fim, recarrega o CSS do Shell; em erro, `Main.notify` com o stderr.
  - **`disable()`:** restaura a folha anterior (`Main.setThemeStylesheet(prev); Main.loadTheme()`), remove o blur, devolve o relógio à posição original e desconecta os sinais. **Não toca no GTK.**
- **`prefs.js`** (GTK4, como no `gnome-gui-control`): um dropdown de variante e switches e spin para as outras chaves. Se `org.gnome.shell.extensions.user-theme` existir e estiver ativa, mostra o aviso `A extensão User Themes também altera o tema do Shell; desative uma das duas.`

- [ ] **Step 4: Shell aninhado isolado** — `tests/nested.sh`

Baseie-se em `gnome-gui-control/dev/nested.sh` (leia-o), com isolamento total:
- crie `ROOT=$(mktemp -d)` e exporte `XDG_CONFIG_HOME`, `XDG_DATA_HOME` e `XDG_STATE_HOME` dentro dele, **antes** do `dbus-run-session`, para o dconf ser novo;
- `GLASS_THEME_THEMES_DIR=$PWD/dist`, `GLASS_THEME_NO_APPLY=1` e `GGC_WORK=$ROOT`;
- copie `extension/` para `$XDG_DATA_HOME/gnome-shell/extensions/glass-theme@luancomputacao/`, compile o schema e anexe o harness ao `extension.js` da cópia (como no `nested.sh` da paleta);
- dentro do `dbus-run-session`, rode um `bash -c` que:
  - executa `gsettings set org.gnome.shell enabled-extensions "['pop-cosmic@system76.com','cosmic-dock@system76.com','pop-shell@system76.com','glass-theme@luancomputacao']"` e `gsettings set org.gnome.shell disable-user-extensions false`;
  - executa `MUTTER_DEBUG_DUMMY_MODE_SPECS=1344x756 gnome-shell --nested --wayland`.

A captura segue o protocolo do `nested.sh` da paleta: `GGC-SHOT <nome>`, `GGC-DONE` e `import` na janela 1344×756.

`tests/harness/shell.js` define `_testHarness()`, que para cada variante (troca em memória, como `gnome-gui-control/dev/harness/themes.js`; recarrega com o mesmo método do `changed::variant`, mas sem o subprocess):
1. captura a barra e a área de trabalho;
2. abre o menu do sistema (`Main.panel.statusArea.aggregateMenu.menu.open()`) e captura;
3. abre o calendário (`dateMenu.menu.open()`) e captura;
4. mostra uma notificação (`Main.notify('Glass', 'Teste')`) e captura;
5. abre a visão geral (`Main.overview.show()`) e captura;
6. fecha tudo.

No fim, loga `GGC-CHECK ok` se não houve `JS ERROR`, e `GGC-DONE`.

- [ ] **Step 5: Rodar e revisar**

```bash
bash tests/build.sh                      # inclui o Shell 42/44
bash tests/nested.sh tests/harness/shell.js
```
Esperado:
- `build ok`;
- capturas de cada variante sem `JS ERROR` da glass-theme;
- barra translúcida com o relógio à direita, menus arredondados e dock de vidro;
- o dconf real intacto (`gsettings get org.gnome.shell enabled-extensions` igual ao de antes).

- [ ] **Step 6: Reportar** com o caminho das capturas. O orquestrador faz o merge de `phase-3-shell` e commita: `feat: add GNOME Shell 42/44 theme, dock styles and applier extension`.

---

### Task 10: Efeitos Liquid Glass no Shell e transições no GTK (fase 3b, spec §13)

Trabalhe no master do glass-theme, depois do merge da Task 5. Esta task e a Task 6 mexem no `extension.js`, então rodam uma depois da outra.

**Files:**
- **Create:**
  - `extension/glass.js`: `GlassSurface`, que liga o desfoque, a máscara arredondada e a borda especular a um ator e os desliga;
  - `extension/liquid.js`: cópia de `gnome-gui-control/liquid.js`;
  - `extension/effects.js`: `Effects`, que aplica tudo nas superfícies e faz as animações;
  - `src/sass/gnome-shell/_glass-effects.scss`;
  - `tests/harness/glass.js`.
- **Modify:**
  - `extension/extension.js`: cria `Effects` no enable e o destrói no disable, seguindo as chaves;
  - o schema, com as chaves `liquid-glass` (b, true) e `liquid-animations` (b, true);
  - `extension/prefs.js`: dois switches, "Vidro fosco" e "Animações líquidas";
  - `src/main/gnome-shell/gnome-shell-{42,44}.scss`: importar `glass-effects`;
  - `src/sass/gtk/_common-3.0.scss`, `_common-4.0.scss` e `src/sass/_variables.scss`: transições;
  - `tests/build.sh`: conferir que o gtk.css tem `transition` em `button`.

**Interfaces:**
- **Consumes:**
  - `RoundedMaskEffect`, a técnica de vidro e a seleção líquida de `gnome-gui-control/extension.js` (linhas 22-39, 285-330, 380-445 e 545-600) e de `liquid.js`. Copie; não importe.
  - As regras de `gnome-gui-control/docs/LAYOUT.md`, §3.1 a §3.4: âncoras 0×0, sem box-shadow no ator com desfoque, máscara GLSL e geometria da pílula.
- **Produces:**
  - `new GlassSurface(actor, {radius, rim})` com `.destroy()`;
  - `new Effects(settings)` com `.destroy()`.

- [ ] **Step 1: Harness primeiro.** Escreva `tests/harness/glass.js` para `tests/nested.sh`. Ele cria um fundo listrado preto e branco, de alto contraste, como o `gnome-gui-control/dev/harness/corner.js`. Para macos-light e macos-dark, captura nesta ordem:
  1. a barra;
  2. um menu da barra no meio da animação (cerca de 120 ms) e depois de assentado;
  3. o menu do sistema (`aggregateMenu` ou `quickSettings`);
  4. o calendário;
  5. uma notificação;
  6. o OSD (`Main.osdWindowManager.show(-1, Gio.ThemedIcon.new('audio-volume-high-symbolic'), null, 0.6)`);
  7. o dock, se houver;
  8. o mesmo menu com a pílula em 3 itens (logue as posições da pílula).

  Depois: mede a taxa de quadros abrindo e fechando um menu 10 vezes, com `liquid-glass` e `liquid-animations` ligadas e com as duas desligadas, contando `after-paint` do stage e logando `GGC-FPS on=<n> off=<n>`. Em seguida faz enable→disable→enable e confere que nada sobra: protótipos originais, nenhum ator `glass-*` em `Main.layoutManager.uiGroup`, nenhum efeito `glass-*` na barra. Termina logando `GGC-CHECK ok|<falhas>` e `GGC-DONE`. Rode e veja falhar.

- [ ] **Step 2: Vidro.** Em `glass.js`, use a técnica da paleta: clone mais desfoque de ator mais `RoundedMaskEffect`, ou desfoque `BACKGROUND` com máscara, se o recorte dos cantos funcionar. Prove com captura ampliada dos cantos. Na borda especular, use `sigma` 30 e `brightness` 0.9, iguais aos da barra. O efeito é criado na abertura e destruído no fechamento ou no `destroy` do ator. Superfícies:
  - menus: envolva `BoxPointer.BoxPointer.prototype.open` e `close`, guardando os originais;
  - banners: `Main.messageTray._bannerBin`;
  - OSD: `Main.osdWindowManager._osdWindows`;
  - Alt+Tab: `SwitcherPopup.SwitcherPopup.prototype._init` ou `show`;
  - dock: `#dashtodockContainer .dash-background`, se existir.
  - Tudo com proteção de versão (42/43/44) e `?.`. Superfície ausente é ignorada, sem exceção.

- [ ] **Step 3: Animações.** Com `liquid-animations` ligada e as animações do sistema ligadas:
  - o menu abre com escala 0.94→1 e opacidade 0→255 em 280 ms com overshoot (curva de `liquid.js` ou `Clutter.AnimationMode.EASE_OUT_BACK`), com o pivô do lado da seta, e fecha em 140 ms com fade e escala 0.98;
  - o OSD entra com escala 0.9→1 e mola;
  - a pílula líquida fica atrás dos itens de cada menu aberto e segue o `hover` e o `key-focus-in`. Ela estica até o próximo item e assenta balançando, com a geometria de `liquid.js`. O hover próprio dos itens fica transparente pela classe `.glass-liquid-menu`.
  - Com `enable_animations` desligado, nada anima.

- [ ] **Step 4: CSS.** `_glass-effects.scss`:
  - `transition-duration: 150ms` em `.popup-menu-item`, `.button`, `.panel-button` e nos toggles rápidos;
  - classes `.glass-rim`, com 1px `rgba(255,255,255,.35)` no topo, e `.glass-liquid-menu`.

  GTK:
  - variáveis `$ease_out: cubic-bezier(0.25, 0.46, 0.45, 0.94)` e `$spring: cubic-bezier(0.34, 1.56, 0.64, 1)`;
  - `transition: all 200ms $ease_out` em button, row, entry, tab, check e radio;
  - o botão do switch com `transition: all 250ms $spring`.

  Teste no `tests/build.sh`: o gtk.css de cada variante tem `transition` numa regra de `button`.

- [ ] **Step 5: Chaves e prefs.** Mudar `liquid-glass` ou `liquid-animations` aplica ou remove os efeitos ao vivo, sem reabilitar a extensão. Rode `tests/prefs.sh` e abra a imagem.

- [ ] **Step 6: Rodar e conferir.** Rode:
  - `bash tests/build.sh`;
  - `bash tests/nested.sh tests/harness/glass.js`;
  - `bash tests/nested.sh tests/harness/shell.js`, para não regredir.

  Abra as capturas e confira:
  - listras borradas sob cada superfície;
  - cantos sem quadrado nem halo;
  - pílula correta;
  - `GGC-FPS` reportado, sem queda abaixo de 80% do "off";
  - nenhum `JS ERROR` da glass-theme;
  - `GGC-CHECK ok`.

  Commit: `feat: Liquid Glass surfaces and animations in the Shell, transitions in GTK`.

### Task 6: Cantos arredondados — viabilidade e decisão (fase 5)

**Files:**
- Create: `extension/roundedCorners.js` (se aprovado), `tests/harness/corners.js`, `docs/decisions/rounded-corners.md`
- Modify: `extension/extension.js` (liga e desliga pelo `round-windows`)

**Interfaces:**
- Consumes: `RoundedMaskEffect` de `gnome-gui-control/extension.js:24-39` (copiar, não importar); `tests/nested.sh`.
- Produces: `RoundedCorners` com `enable(settings)` e `disable()`. Conecta em `global.display` `window-created` e varre `global.get_window_actors()`, acrescentando por janela um efeito com o raio `corner-radius` aplicado ao `get_frame_rect()` relativo ao `get_buffer_rect()`. Ignora janelas maximizadas e em tela cheia (atualiza nos sinais `notify::maximized-*` e `notify::fullscreen`).

- [ ] **Step 1:** Harness `tests/harness/corners.js` que abre, no shell aninhado, uma janela GTK3 (`gtk3-widget-factory`), uma GTK4 (`gtk4-widget-factory`) e uma X11 sem CSD (`xterm`, se existir). Ele captura os cantos ampliados (como o `corner.js` da paleta), maximiza uma delas e captura de novo.
- [ ] **Step 2:** Implemente `roundedCorners.js` e rode o harness. Critérios para aprovar:
  - nenhum canto quadrado nem halo nas três janelas;
  - a sombra das janelas GTK continua visível;
  - janela maximizada sem máscara;
  - sem `JS ERROR`;
  - com 10 janelas abertas, o shell aninhado continua fluido (meça com `GGC` o tempo de 60 frames de uma animação da visão geral, antes e depois, e reporte os números).
- [ ] **Step 3:** Escreva `docs/decisions/rounded-corners.md` com os números, as capturas e a decisão. Se **não** aprovar, remova o código e a chave `round-windows` vira um aviso nas preferências recomendando a extensão "Rounded Window Corners". Corrija também a spec (cópia em `docs/specs/`).
- [ ] **Step 4: Reportar.** Commit pelo orquestrador: `feat: rounded window corners` ou `docs: record rounded corners decision (plan B)`.

---

### Task 7: Paleta: temas Grafite e "Aplicar tema ao sistema" (fase 4, repositório `gnome-gui-control`)

**Files:**
- Modify:
  - `themes.js` (duas entradas no fim da lista);
  - `stylesheet.css` (blocos 9 e 10, copiando a estrutura dos blocos 7 e 8 do macOS);
  - `schemas/org.gnome.shell.extensions.gnome-gui-control.gschema.xml` (duas `<choice>` e a chave `apply-to-system` b, padrão `false`);
  - `extension.js` (sincronia);
  - `prefs.js` (linha condicional);
  - `README.md` (tabela macOS com as 4 linhas e o texto);
  - `metadata.json` (10 temas);
  - `dev/docs-images.sh` (grade macOS 2×2 com os rótulos "macOS Claro", "macOS Escuro", "Grafite Claro" e "Grafite Escuro");
  - `docs/LAYOUT.md` (seção 3.5: sincronia e teste de coerência).
- Create: `dev/palette-sync-check.js`

**Interfaces:**
- Produces:
  - ids `macos-graphite-light` (label `macOS Claro (Grafite)`) e `macos-graphite-dark` (label `macOS Escuro (Grafite)`), com as cores da Task 2;
  - a chave `apply-to-system`.

- [ ] **Step 1: Temas** — entradas em `themes.js` (mesmo formato das existentes):
```js
    {
        id: 'macos-graphite-light', label: 'macOS Claro (Grafite)', mode: 'light',
        base: '#f2f2f7', mantle: '#e5e5ea', crust: '#d1d1d6', text: '#1d1d1f', subtext: '#6e6e73',
        accent: '#6e6e73', onAccent: '#ffffff',
    },
    {
        id: 'macos-graphite-dark', label: 'macOS Escuro (Grafite)', mode: 'dark',
        base: '#2c2c2e', mantle: '#1c1c1e', crust: '#000000', text: '#f5f5f7', subtext: '#98989d',
        accent: '#636366', onAccent: '#ffffff',
    },
```
CSS: copie os blocos `.cp-theme-macos-light` e `.cp-theme-macos-dark` trocando o id e as cores de destaque. Pílula: `rgba(139,139,143,0.96)` → `rgba(110,110,115,0.88)` no claro; `rgba(130,130,133,0.96)` → `rgba(99,99,102,0.86)` no escuro (o `accent` clareado 20%, como em `docs/LAYOUT.md` §3.5). O foco da busca e o cursor usam o `accent`.

- [ ] **Step 2: Sincronia.** Em `extension.js`, no handler de `changed` das configurações (onde hoje se chama `_applyThemeAndGlass`), para a chave `theme`:
```js
_syncSystemTheme() {
    if (!this._settings.get_boolean('apply-to-system'))
        return;
    const source = Gio.SettingsSchemaSource.get_default();
    if (!source.lookup('org.gnome.shell.extensions.glass-theme', true))
        return;
    new Gio.Settings({schema_id: 'org.gnome.shell.extensions.glass-theme'})
        .set_string('variant', this._settings.get_string('theme'));
}
```
Importe `Gio` no topo. Em `prefs.js`, acrescente a linha "Aplicar tema ao sistema" (switch ligado a `apply-to-system`, subtítulo `Troca também o tema dos apps, da barra e do dock (requer o tema Glass)`), só quando o `lookup` acima achar o schema.

- [ ] **Step 3: Coerência das cores** — `dev/palette-sync-check.js` (`gjs -I . dev/palette-sync-check.js`):
  - lê `../glass-theme/palettes.json`; se não existir, imprime `glass-theme ausente, pulando` e sai com 0;
  - compara, para cada id de `themes.js`, os campos `mode`, `base`, `mantle`, `crust`, `text`, `subtext`, `accent` e `onAccent`;
  - imprime `cores em sincronia` ou a lista de diferenças, saindo com 1.

- [ ] **Step 4: Verificar**
```bash
glib-compile-schemas --strict --dry-run schemas/
gjs -I . dev/liquid-check.js
dev/nested.sh dev/harness/cycle.js                                        # GGC-CHECK ok
GGC_THEMES=macos-graphite-light,macos-graphite-dark dev/nested.sh dev/harness/themes.js
dev/prefs.sh /tmp/ggc-test/prefs-graphite macos-graphite-dark             # sem rolagem aninhada
dev/docs-images.sh /tmp/ggc-test/docs-check                               # revisar e copiar para docs/images
```
As capturas dos dois Grafite precisam ter texto legível na pílula. Copie as imagens revisadas para `docs/images/`.

- [ ] **Step 5: Reportar.** Commits pelo orquestrador: `feat: add macOS graphite themes` e `feat: sync palette theme to the Glass system theme`.

---

### Task 8: Documentação, CI e versão 0.1.0 (fase 6)

**Files:**
- Create: `glass-theme/.github/workflows/ci.yml`, `glass-theme/CHANGELOG.md`, `glass-theme/docs/MAINTENANCE.md`, `glass-theme/docs/images/*.png`
- Modify: `glass-theme/README.md`

- [ ] **Step 1: CI.** Job `ubuntu-22.04` que instala `sassc`, `dconf-cli`, `dbus`, `gsettings-desktop-schemas` e `python3`, depois roda `bash tests/build.sh` e `bash tests/run-cli-tests.sh`. Não é executado aqui, porque não há remote. Valide a sintaxe com `python3 -c "import yaml,sys;yaml.safe_load(open('.github/workflows/ci.yml'))"`; se o PyYAML faltar, revise à mão.
- [ ] **Step 2: README** em português:
  - o que é e o crédito ao WhiteSur;
  - requisitos (`sudo apt install sassc` para o build);
  - instalação (`./build.sh && bin/glass-theme install && gnome-extensions enable glass-theme@luancomputacao`);
  - troca de variante (preferências, `glass-theme apply <id>` ou a paleta);
  - desinstalação;
  - limitações (seção 5.2 e seção 11 da spec, com as instruções para VS Code e Chrome);
  - imagens geradas com `tests/gtk-shots.sh` e `tests/nested.sh`.
- [ ] **Step 3: `docs/MAINTENANCE.md`**, no estilo do `gnome-gui-control/docs/LAYOUT.md`: estrutura, como adicionar uma variante, regras (contraste, nada de PNG, `disable()` não reverte o GTK, testes isolados), como testar e como trazer correções do upstream.
- [ ] **Step 4: `CHANGELOG.md`** com `## 0.1.0 — 2026-12-17` e o resumo das fases.
- [ ] **Step 5: Reportar.** O orquestrador commita `docs: README, maintenance guide, CI and changelog` e cria a tag `git tag -a v0.1.0 -m "Glass 0.1.0"`.

---

### Task 9: Validação na máquina real (só com autorização do usuário)

Feita pelo orquestrador, depois de perguntar ao usuário:
1. `cd ../glass-theme && ./build.sh && bin/glass-theme install && bin/glass-theme apply macos-dark`;
2. `gnome-extensions enable glass-theme@luancomputacao` e `Alt+F2` → `r`;
3. na paleta: ligar "Aplicar tema ao sistema" e trocar o tema;
4. conferir que bloquear e desbloquear a tela não faz os apps piscarem;
5. mostrar ao usuário como reverter: `glass-theme uninstall`.

---

## Self-review (feito)

- **Cobertura da spec:** seção 4 nas Tasks 1 a 3; seção 5 na Task 4; seção 6 nas Tasks 5 e 6; seção 7 na Task 7; seção 8 nas Tasks 2 a 5; seção 10 nas fases 0 a 6, que correspondem às Tasks 1 a 8; a validação real (critério da fase 2) na Task 9.
- **Desvio consciente da spec:** `bin/glass-theme` é escrito em **Python 3 (stdlib)** em vez de bash, por causa da manipulação segura de JSON no manifesto. O Python 3 já vem no Pop!_OS e no Ubuntu.
- **Nomes conferidos:** `palette.py` (`ids`, `get`, `scss`, `json`, `derive`, `contrast`), as variáveis `$glass_*`, as variáveis de ambiente `GLASS_THEME_DIST`, `GLASS_THEME_PALETTES`, `GLASS_THEME_THEMES_DIR`, `GLASS_THEME_NO_APPLY` e `GLASS_TEST_ROOT`, e as chaves do schema.
