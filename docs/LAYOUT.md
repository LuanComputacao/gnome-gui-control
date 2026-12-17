# Layout, vidro e animação: guia de manutenção

Este guia reúne o que foi aprendido ao construir o visual da extensão: a paleta (Liquid Glass), a seleção líquida, os temas e a janela de preferências. Ele explica **como as peças se encaixam**, **as regras que não podem ser quebradas e por quê**, e **como testar e regenerar as imagens** sem depender de memória.

Regra geral: toda mudança visual é conferida no shell aninhado (`dev/nested.sh`) e no render das preferências (`dev/prefs.sh`) antes do `make install`. Os comandos estão na seção [Como testar](#4-como-testar).

> Alvo: GNOME Shell 42 a 44, com a API legada (`imports.gi`). Desenvolvido e testado no GNOME 42.9 sobre X11 (Pop!_OS, tema de ícones Pop).

---

## 1. Onde está cada coisa

| Arquivo | O que tem |
| :--- | :--- |
| `extension.js` | A paleta. Montagem em `_buildUI`, posição em `_centerPanel`, tema e vidro em `_applyThemeAndGlass`, linhas em `_populate`, navegação em `_selectIndex` e a pílula animada em `_moveSelection`. Também a máscara arredondada `RoundedMaskEffect`. |
| `liquid.js` | A geometria da animação líquida (`liquidFrame`, `LIQUID_MS`). É usada pela paleta **e** pelo preview das preferências. |
| `stylesheet.css` | Estilos base (`.cp-*`) e um bloco por tema (`.cp-theme-<id> ...`). |
| `themes.js` | Cores de cada tema (`base`, `mantle`, `crust`, `text`, `subtext`, `accent`, `onAccent`) e o gradiente do vidro (`glassGradient`). |
| `prefs.js` | A janela de preferências. `buildPrefsWidget` monta a tela, `_buildPreviewCss` gera o CSS do preview ao vivo e o botão "Testar animação" roda a animação. |
| `commands.js` | Os comandos e a busca (`scoreEntry`). Gera um comando por tema a partir de `Themes.THEMES`. |
| `schemas/*.gschema.xml` | As configurações. A chave `theme` aceita só os ids listados em `<choices>`. |
| `dev/` | Ferramentas de teste e de geração de imagens (seção 4). Não entram no pacote (`make pack`). |

Referência visual: o mockup que guiou o layout está no histórico do git:

```bash
git show c543427:docs/images/hero-mocha.png > /tmp/mockup.png
```

---

## 2. Anatomia da paleta

```
global.stage
└─ cp-backdrop             St.Widget do tamanho do monitor; recebe mouse e teclado (Main.pushModal)
   └─ cp-panel             St.BoxLayout vertical, 670 px de largura
      ├─ glassAnchor       Clutter.Actor 0×0 (fora do fluxo do layout)
      │  ├─ _glass         clip_to_allocation; efeitos: máscara arredondada + blur
      │  │  └─ Clutter.Clone(uiGroup)   posicionado em −(posição do painel na tela)
      │  └─ cp-glass       St.Widget: gradiente do tema, borda e raio de 24 px
      ├─ cp-specular-rim   brilho de 1 px no topo (cp-rim-left + cp-rim-right)
      ├─ cp-search-box     → St.Entry cp-search-entry (ícone cp-search-icon)
      └─ cp-scroll         St.ScrollView, max-height 420 px, padding vertical
         └─ cp-list        St.BoxLayout vertical, spacing 6 px
            ├─ _selectionAnchor   Clutter.Actor 0×0 → cp-selection (a pílula)
            └─ cp-row × N         cp-icon · cp-title · caixa de cp-keycap
```

- As duas camadas do vidro acompanham o tamanho do painel por `Clutter.BindConstraint` e são pintadas por baixo do conteúdo porque são o primeiro filho.
- A pílula é um único ator que **se move** entre as linhas. Ela não é um fundo da linha selecionada. A linha selecionada recebe só a classe `cp-row-selected`, que troca a cor do texto.
- Ordem em `open()`: `_buildUI` → `_applyThemeAndGlass` → `global.stage.add_child(backdrop)` → `_populate('')` → `_centerPanel` → `Main.pushModal`.

---

## 3. Diretrizes

Cada regra traz o sintoma que apareceu quando ela foi quebrada. Se um desses sintomas voltar, comece por aqui.

### 3.1 Layout em St/Clutter

1. **Camadas fora do layout vão dentro de uma âncora `Clutter.Actor({width: 0, height: 0})`.** É o caso da pílula e do vidro. O tamanho fixo impede que o tamanho animado delas volte para o cálculo da lista.
   *Sintoma:* com navegação rápida, as linhas alargavam para a direita a cada tecla e cortavam a pílula e o texto. Sem o tamanho fixo, a altura da lista também cresce sem limite (o `dev/harness/cycle.js` mede isso).
2. **Não ponha padding em `.cp-list`. O respiro vertical vai em `.cp-scroll`.** O `St.Viewport` recorta os filhos na caixa de conteúdo, que não inclui o padding. Com padding na lista, a primeira e a última linha ficam cortadas quando a rolagem chega nelas, e o balanço da pílula também é cortado.
   *Sintoma:* depois de ciclar por todas as opções, a primeira voltava cortada no topo.
3. **Ao selecionar o índice 0, role para `0`, não para `box.y1` da linha.** Senão o respiro acima da primeira linha some (`_selectIndex`).
4. **Geometria de linha só existe com o backdrop no stage.** Por isso `_populate('')` roda depois de `global.stage.add_child`. Leia a posição com `get_allocation_box()`, que força o relayout, e em coordenadas relativas à âncora.
   *Sintoma:* avisos `St-CRITICAL ... not in the stage` e pílula com altura 0.

### 3.2 Vidro e desfoque

5. **O desfoque é feito sobre um clone, não sobre o framebuffer.** `Shell.BlurEffect` em modo `BACKGROUND` não aceita máscara, e no GNOME 42 a 44 ele não tem raio de canto: as quinas ficam quadradas. A solução em uso:
   - um `Clutter.Clone` de `Main.layoutManager.uiGroup`, posicionado em `−(backdrop + posição do painel)` para alinhar com o que está atrás (`_centerPanel`);
   - `Shell.BlurEffect` em modo **`ACTOR`** sobre esse clone;
   - `RoundedMaskEffect` (`Shell.GLSLEffect` com a SDF de um retângulo arredondado) recortando o resultado.

   *Sintoma:* uma quina quadrada desfocada aparecia além da borda arredondada.
6. **A ordem dos efeitos importa: o primeiro adicionado é o mais externo e roda por último.** A máscara é adicionada **antes** do blur. Se a ordem for invertida, o blur espalha a borda da máscara.
7. **O raio da máscara vem do CSS.** É o `border-radius` de `.cp-glass`, lido em `notify::allocation`. Mude o raio só no CSS.
8. **Clone de `uiGroup`, nunca de `window_group`.** Um `Clutter.Clone` escala a fonte para o tamanho dele, e o `window_group` tem alocação 0×0, então o clone não pinta nada.
9. **O backdrop fica em `global.stage`, acima do `uiGroup`, e não no chrome (`addChrome`).** Assim o clone copia janelas, barra e dock sem copiar a própria paleta. A entrada de teclado e mouse vem do `Main.pushModal`.
10. **Com o desfoque desligado nas preferências, `_glass` é escondido** e fica só a tinta `cp-glass`.

### 3.3 Estilo (CSS)

11. **Sem `box-shadow` no painel e na pílula.** Junto com o desfoque, as sombras geravam halos e faixas escuras. A profundidade vem do gradiente do vidro, da borda clara e do brilho especular.
12. **Neutralize o anel de foco do tema do shell:** `.cp-search-entry:focus { box-shadow: none; }`. O tema Pop desenha um anel laranja em `StEntry:focus`. O foco é marcado pela borda do tema.
13. **Ícones simbólicos que existem no Pop e no Adwaita, sempre com fallback.** Use `fallback_icon_name` no St e `Gio.ThemedIcon.new_from_names([nome, 'view-grid-symbolic'])` no GTK. O mapa categoria → ícone fica em `CATEGORY_ICONS` (`extension.js`).
14. **A pílula e a linha têm o mesmo raio (12 px)**, para a pílula assentar exatamente sobre a linha no fim da animação.

### 3.4 Seleção líquida

15. **A geometria da animação vive só em `liquid.js`.** A paleta e o preview das preferências importam o mesmo arquivo. Ajuste lá, e as duas telas mudam juntas.
16. **Como funciona `liquidFrame(t, from, to)`:**
    - a borda da frente (`lead`) chega ao destino em 65% do tempo;
    - a borda de trás (`trail`) parte com 12% de atraso;
    - as duas seguem a mola amortecida `1 − e^(−6p)·cos(2.6πp)`, que passa do alvo em cerca de 13% e volta;
    - a altura nunca fica abaixo de 60% da linha;
    - a largura compensa a altura (esticada fica mais fina, espremida fica mais larga), limitada entre 0.88 e 1.04;
    - a duração total é `LIQUID_MS = 460` ms.
17. **Na paleta (`_moveSelection`):**
    - cada pulo é uma `Clutter.Timeline`, e um pulo novo para o anterior (navegação rápida);
    - a cor do texto troca quando `lead ≥ 0.5`, ou seja, quando o líquido já entrou na linha de destino;
    - no fim, `settle()` crava a geometria exata da linha;
    - não há animação com animações desligadas, na primeira exibição da pílula, com geometria igual ou com altura 0.
18. **Ao mexer em `liquid.js`, rode `gjs -I . dev/liquid-check.js`.** Ele confere começo e fim exatos, overshoot entre 0 e 15%, altura mínima, limites da largura e o esticar no início do pulo, para os dois sentidos.

### 3.5 Temas

19. **Um tema novo precisa de quatro lugares; não esqueça nenhum:**
    1. `themes.js`: entrada com `id`, `label`, `mode` (`light`/`dark`) e as cores, incluindo `onAccent`.
    2. `stylesheet.css`: um bloco `.cp-theme-<id>` com borda do vidro, separador da busca, entrada e `:focus`, pílula, título e ícone, linha selecionada e keycaps. Copie o bloco de um tema do mesmo modo.
    3. O schema: `<choice value="<id>"/>` na chave `theme`. Sem isso, trocar para o tema falha.
    4. README: tabela de cores e imagens (regenere com `dev/docs-images.sh`).

    O comando de troca na paleta e a opção nas preferências saem sozinhos de `Themes.THEMES`.

    **Sincronia com o tema do sistema:** com `apply-to-system` ligado, trocar o tema da paleta grava o mesmo id na chave `variant` de `org.gnome.shell.extensions.glass-theme` (`_syncSystemTheme`, sem efeito se o schema não existe). Os ids dos temas precisam ser iguais aos das variantes do Glass. Confira as cores com `gjs -I . dev/palette-sync-check.js`, que compara com `../glass-theme/palettes.json` (sem o projeto, imprime `glass-theme ausente, pulando`).
20. **Receita das cores:**
    - **Pílula:** gradiente vertical do `accent` clareado 20% com alfa 0.96 até o `accent` com alfa 0.88 (claro) ou 0.86 (escuro). "Clareado 20%" é `c + (255 − c) × 0.2` por canal; por exemplo, `#007aff` vira `rgb(51, 149, 255)`.
    - **Texto sobre a pílula:** `onAccent`. Escolha pelo contraste: no Latte Rose o branco não passa, então ele usa `#1e1e2e`.
    - **Vidro:** gradiente `base` → `mantle`. O alfa vem da opacidade configurada (limitada a 0.20–0.95), com −0.08 no topo e +0.06 embaixo (`glassGradient`).
    - **Keycaps:** nos temas escuros, `crust` com alfa 0.80; nos claros, branco translúcido com borda escura suave.
21. **O CSS de cada tema é escrito à mão em `stylesheet.css`.** O `prefs.js` gera o equivalente a partir de `themes.js` (`_buildPreviewCss`). Se mudar uma regra visual num, mude no outro.

### 3.6 Preferências (GTK4/libadwaita)

22. **Não crie `Gtk.ScrolledWindow` em `buildPrefsWidget`.** O GNOME coloca o widget dentro de `Adw.PreferencesWindow > PreferencesPage > PreferencesGroup`, e a `PreferencesPage` já rola. Uma rolagem interna fica com a altura mínima dela e rola por conta própria.
    *Sintoma:* barra de rolagem nas configurações mesmo com espaço sobrando na janela.
23. **O preview espelha a paleta em escala menor:** raio 20, busca 18 px, título 15 px, keycap 12 px. Mudanças de layout na paleta precisam ser repetidas em `_buildPreviewCss` e na montagem do preview.
24. **Os tick callbacks do GTK rodam antes do layout.** Por isso, em repouso, a pílula do preview é desenhada pelo CSS da linha selecionada (`.ggc-preview-row-selected`). A pílula móvel só aparece durante "Testar animação", com a classe `ggc-preview-hopping`.
25. **A lista do preview é um `Gtk.Overlay` com `set_measure_overlay(linhas, true)`.** Assim o tamanho vem das linhas e a camada da pílula fica por baixo.
26. **GTK 4.6 (GNOME 42): `cssProvider.load_from_data(css)` recebe um argumento só.** Passar `-1` gera aviso.

---

## 4. Como testar

### 4.1 Requisitos

- Sessão **X11**: as capturas usam `import` na janela do shell aninhado.
- `gnome-shell`, `dbus-run-session`, `xwininfo`, `gjs`, `xvfb-run` e o ImageMagick (`convert`, `import`, `montage`, `identify`).
- A extensão habilitada no dconf do usuário (`make enable`). O shell aninhado lê o dconf real e carrega a cópia de teste do código.

Tudo o que os scripts geram fica em `$GGC_WORK`, que por padrão é `/tmp/ggc-test`, fora do repositório.

> ⚠️ O shell aninhado usa o **dconf real**. Harnesses não devem gravar configurações; troque valores só em memória, como faz o `dev/harness/themes.js`.

### 4.2 Animação (segundos, sem shell)

```bash
gjs -I . dev/liquid-check.js        # → "liquid.js ok"
```

### 4.3 Paleta no shell aninhado

```bash
dev/nested.sh dev/harness/<nome>.js
```

O script copia o código atual para `$GGC_WORK/share/gnome-shell/extensions/` e injeta o harness logo após o `enable()`. Em seguida, sobe um `gnome-shell --nested --wayland` de 1344×756, salva uma captura a cada `GGC-SHOT <nome>` logado e, no fim, mostra as linhas `GGC-*` e os erros de JS da extensão.

| Harness | O que faz | Resultado esperado |
| :--- | :--- | :--- |
| `cycle.js` | Navega por todas as linhas a cada 150 ms (mais rápido que a animação) até voltar à primeira. | `GGC-CHECK ok`: largura das linhas constante, rolagem em 0 e pílula sobre a linha 0. Captura `cycle.png`. |
| `corner.js` | Põe listras pretas e brancas atrás da paleta, como janelas reais. | Captura `corner.png`. Amplie um canto (comando abaixo) e confira: nada de quina quadrada fora da borda. |
| `themes.js` | Abre a paleta com 4 resultados e passa por todos os temas, em fundo claro ou escuro conforme o tema. `GGC_THEMES=id1,id2` limita a lista. | Uma captura por tema e linhas `GGC-PANEL <id> x y largura altura`. |

Ampliar o canto superior direito do painel:

```bash
read -r X Y W H < <(grep -o 'GGC-PANEL corner .*' /tmp/ggc-test/shell.log | cut -d' ' -f3-)
convert /tmp/ggc-test/shots/corner.png -crop 60x60+$((X + W - 40))+$((Y - 20)) +repage \
    -filter point -resize 400% /tmp/ggc-test/canto.png
```

**Escrevendo um harness novo:** defina `function _testHarness()`. Ele é anexado ao fim do `extension.js` da cópia de teste e enxerga `_extension`, `GLib`, `St`, `Main`, `Themes`, `Commands` e `Liquid`.
- Espere uns 4 s antes de abrir a paleta, para o shell terminar de subir.
- Logue `GGC-SHOT <nome>` para pedir uma captura e deixe a tela parada por cerca de 1 s depois.
- Logue `GGC-DONE` para encerrar. Sem ele, o script desiste em 90 s.
- Use `GGC-CHECK ok` ou `GGC-CHECK FALHOU: ...` para resultados automáticos.

### 4.4 Preferências sem sessão gráfica

```bash
dev/prefs.sh /tmp/ggc-test/prefs [tema=mocha] [largura=690] [altura=880] [hop]
```

Abre `buildPrefsWidget()` no Xvfb dentro da mesma estrutura que o GNOME usa (seção 3.6) e grava `/tmp/ggc-test/prefs.png`. As configurações ficam em memória. A saída informa a altura da página, se ela rola e se há **rolagem aninhada** (deve aparecer `sem rolagem aninhada`). Com `hop`, ele clica em "Testar animação" e salva também `-hop90`, `-hop180`, `-hop320` e `-hop1200`, os quadros da animação.

### 4.5 Na sessão real

```bash
make install
```

- **Paleta:** no X11, `Alt + F2` → `r` para reiniciar o shell. No Wayland, saia e entre de novo.
- **Preferências:** basta fechar e reabrir a janela, que roda num processo separado.

### 4.6 Checklist visual antes de commitar

- [ ] `gjs -I . dev/liquid-check.js` ok, se `liquid.js` mudou.
- [ ] `dev/nested.sh dev/harness/cycle.js` → `GGC-CHECK ok`.
- [ ] Cantos arredondados sem quina (`corner.js`), se mexeu no vidro, raio ou desfoque.
- [ ] Temas claros e escuros legíveis (`themes.js`), incluindo o texto sobre a pílula.
- [ ] Preferências sem rolagem aninhada (`dev/prefs.sh`) e preview igual à paleta.
- [ ] Na sessão real: segurar `↓` não alarga as linhas; dar a volta na lista não corta a primeira; desfoque desligado e animações desligadas continuam corretos.
- [ ] Sem `JS ERROR` nem `St-CRITICAL` da extensão (os scripts já mostram).

---

## 5. Imagens da documentação

```bash
dev/docs-images.sh                  # grava em docs/images/
dev/docs-images.sh /tmp/previa      # ou numa pasta para revisar antes
```

O script captura todos os temas no shell aninhado, renderiza as preferências e monta:

| Imagem | Como é feita |
| :--- | :--- |
| `hero-mocha.png` | A captura do tema Mocha inteira; o cursor do canto é tapado com um retalho vizinho. |
| `themes-catppuccin.png` | Recorte de cada painel (posição tirada de `GGC-PANEL`, com 30 px de margem e cantos arredondados) numa grade 3×2 com rótulos, sobre o fundo claro. |
| `themes-macos.png` | O mesmo para os dois temas macOS, numa grade 2×2 (macOS e Grafite). |
| `preferences-preview.png` | A janela de preferências (700×1060, sem rolagem), com cantos arredondados e sombra, sobre o fundo escuro. |

Os fundos desfocados (`bg-dark.png` e `bg-light.png`) são gerados uma vez em `$GGC_WORK` (`make_backgrounds` em `dev/lib.sh`). Apague-os para refazer. Revise as imagens antes de commitar; os rótulos das grades estão fixos no script e precisam acompanhar temas novos.

---

## 6. Histórico: problemas e correções

| Sintoma | Causa | Correção |
| :--- | :--- | :--- |
| Layout diferente do mockup | Visual antigo (squircle, rodapé, sem ícones) | Busca em cápsula com ícone, linhas com ícone por categoria, keycaps escuras, pílula clara, rodapé removido. |
| Anel laranja na busca | `box-shadow` do `StEntry:focus` do tema Pop | `box-shadow: none` em `.cp-search-entry` e `:focus` (3.3). |
| Halos e faixas escuras no vidro | `box-shadow` no painel e na pílula somado ao desfoque | Sombras removidas (3.3). |
| Seleção trocava sem fluidez | Troca seca da classe da linha | Pílula única animada por `liquid.js` (3.4). |
| Linhas alargando com navegação rápida | Tamanho animado da pílula voltando para a largura da lista | Âncora 0×0 (3.1). |
| Primeira opção cortada no topo após ciclar | Padding em `.cp-list` recortado pelo viewport e rolagem até `box.y1` | Padding em `.cp-scroll`; rolar para 0 no índice 0 (3.1). |
| Quina quadrada além da borda arredondada | `BlurEffect` `BACKGROUND` não aceita máscara | Clone de `uiGroup` + blur `ACTOR` + `RoundedMaskEffect` (3.2). |
| Vidro sem nada desfocado | Clone de `window_group`, que tem alocação 0×0 | Clone de `uiGroup`; backdrop no `global.stage` (3.2). |
| `St-CRITICAL ... not in the stage` | `_populate` antes do backdrop entrar no stage | Ordem nova em `open()` (seção 2). |
| Pílula do preview virava uma linha fina | Tick callback do GTK roda antes do layout | Pílula em repouso desenhada pelo CSS da linha (3.6). |
| Aviso em `load_from_data` | Assinatura do GTK 4.6 | Um argumento só (3.6). |
| Rolagem nas preferências com espaço sobrando | `ScrolledWindow` próprio dentro da `PreferencesPage` | Rolagem interna removida (3.6). |
| Buscar "macos" não priorizava os temas macOS | Palavra "catppuccin" fixa nos comandos de tema | Palavras-chave vêm do `label`; prefixo de palavra no título pontua melhor que a busca fuzzy. |

---

## 7. Limitações conhecidas

- O vidro não acompanha o deslize de 16 px da abertura: o clone é posicionado para a posição final do painel.
- A lupa de acessibilidade não amplia a paleta, que fica no `global.stage`, acima do `uiGroup`.
- Não testados a fundo: vários monitores, temas claros com desfoque desligado e sessão Wayland real.
- As ferramentas de `dev/` dependem de uma sessão X11 para capturar o shell aninhado.
