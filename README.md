<div align="center">

# GNOME GUI Control

**Command Palette estilo VS Code para GNOME Shell com estética Apple Liquid Glass, 10 temas (6 Catppuccin e 4 macOS: claro/escuro, Azul e Grafite), controle nativo de janelas/workspaces e auto-atualização.**

![GNOME Shell 42-44](https://img.shields.io/badge/GNOME%20Shell-42%20%E2%80%93%2044-4A86CF?style=flat-square&logo=gnome&logoColor=white)
![Catppuccin 6 Themes](https://img.shields.io/badge/Catppuccin-6%20Themes-CBA6F7?style=flat-square)
![X11 & Wayland](https://img.shields.io/badge/Display-X11%20%26%20Wayland-89B4FA?style=flat-square)
![License: MIT](https://img.shields.io/badge/License-MIT-A6E3A1?style=flat-square)

<br/>

![GNOME GUI Control — Liquid Glass Command Palette](docs/images/hero-mocha.png)

</div>

---

## O que é?

O **GNOME GUI Control** traz uma **Command Palette centralizada** (`Super + Shift + P`) diretamente para o compositor do GNOME Shell. Em vez de memorizar dezenas de atalhos de janelas, workspaces, monitores e tiling, você abre a paleta, digita o que deseja fazer (com busca fuzzy) e executa com `Enter` — vendo também o atalho configurado em tempo real.

## Recursos principais

- **Estética Apple Liquid Glass:** painel translúcido com brilho especular na borda, barra de busca em cápsula, desfoque gaussiano ao vivo (`Shell.BlurEffect`) recortado nos cantos arredondados e seleção líquida: ao trocar de item, a pílula estica até o próximo e balança ao assentar, como no iOS.
- **Execução nativa (X11 e Wayland):** controla workspaces, janelas e monitores diretamente pelas APIs do Mutter/GNOME Shell (sem depender de `xdotool`).
- **Leitura dinâmica de atalhos:** lê os atalhos reais configurados no `GSettings` da sua sessão (incluindo atalhos do Pop Shell, quando instalado).
- **10 temas:** 6 Catppuccin (3 claros + 3 escuros) e 4 macOS (Claro/Escuro, Azul e Grafite). Alterne ao vivo pela própria paleta ou pela janela de preferências.
- **Auto-atualização (Self-Update):** atualize a extensão diretamente pela listagem de comandos usando o último release publicado no GitHub.

---

## 6 Temas Catppuccin (Claro & Escuro)

Baseados na [paleta oficial Catppuccin](https://catppuccin.com/palette/):

![6 Temas Catppuccin](docs/images/themes-catppuccin.png)

| Tema | Modo | Base | Mantle | Crust | Text | Accent |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Catppuccin Latte** | Claro | `#eff1f5` | `#e6e9ef` | `#dce0e8` | `#4c4f69` | `#1e66f5` |
| **Catppuccin Latte Mauve** | Claro | `#eff1f5` | `#e6e9ef` | `#dce0e8` | `#4c4f69` | `#8839ef` |
| **Catppuccin Latte Rose** | Claro | `#eff1f5` | `#e6e9ef` | `#dce0e8` | `#4c4f69` | `#ea76cb` |
| **Catppuccin Frappé** | Escuro | `#303446` | `#292c3c` | `#232634` | `#c6d0f5` | `#8caaee` |
| **Catppuccin Macchiato** | Escuro | `#24273a` | `#1e2030` | `#181926` | `#cad3f5` | `#b7bdf8` |
| **Catppuccin Mocha** | Escuro | `#1e1e2e` | `#181825` | `#11111b` | `#cdd6f4` | `#cba6f7` |

## Temas macOS (Azul & Grafite, Claro & Escuro)

Baseados nas aparências do macOS: cinzas do sistema, cor de destaque Azul ou Grafite e texto branco na seleção:

![Temas macOS](docs/images/themes-macos.png)

| Tema | Modo | Base | Mantle | Crust | Text | Accent |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **macOS Claro (Azul)** | Claro | `#f2f2f7` | `#e5e5ea` | `#d1d1d6` | `#1d1d1f` | `#007aff` |
| **macOS Escuro (Azul)** | Escuro | `#2c2c2e` | `#1c1c1e` | `#000000` | `#f5f5f7` | `#0a84ff` |
| **macOS Claro (Grafite)** | Claro | `#f2f2f7` | `#e5e5ea` | `#d1d1d6` | `#1d1d1f` | `#6e6e73` |
| **macOS Escuro (Grafite)** | Escuro | `#2c2c2e` | `#1c1c1e` | `#000000` | `#f5f5f7` | `#636366` |

### Aplicar tema ao sistema

Com a extensão **Glass Theme** (`glass-theme@luancomputacao`, projeto `glass-theme`; instale com `glass-theme install`) instalada, a opção **Aplicar tema ao sistema** (nas preferências) troca também o tema dos apps, da barra e do dock sempre que você muda o tema da paleta. Sem o Glass, a opção nem aparece.

---

## Preferências com Pré-visualização ao Vivo

A janela de configurações (`gnome-extensions prefs gnome-gui-control@luancomputacao`) inclui uma **pré-visualização ao vivo** que acompanha o tema e a opacidade do vidro em tempo real. O botão **Testar animação** mostra a transição líquida da seleção:

![Preferências com Live Preview](docs/images/preferences-preview.png)

---

## Auto-atualização (Self-Update)

Na própria paleta, execute **`Atualizar Extensão (GNOME GUI Control)`**:
1. A extensão consulta de forma assíncrona a última release em `github.com/<owner>/<repo>/releases/latest`.
2. Compara a versão com a instalada atualmente.
3. Se houver versão mais nova com um `.shell-extension.zip` anexado, baixa e instala via `gnome-extensions install --force` e notifica na área de trabalho.

---

## Instalação (local)

```bash
# 1. Clonar o repositório
git clone https://github.com/LuanComputacao/gnome-gui-control.git
cd gnome-gui-control

# 2. Compilar schema GSettings, empacotar e instalar na sessão do usuário
make install
```

> **Importante (X11 — ex.: Pop!_OS, Ubuntu):** após o `make install`, reinicie o GNOME Shell primeiro com `Alt + F2`, digite `r` e pressione `Enter` para ele reconhecer a extensão. Só depois habilite:
```bash
make enable
```

Em **Wayland**, faça logout e login novamente antes de rodar `make enable`.

---

## Atalhos e Uso

- **`Super + Shift + P`**: abrir/fechar a Command Palette (configurável nas preferências)
- **`↑` / `↓`** (ou `Ctrl + P` / `Ctrl + N` / `Tab`): navegar pelos comandos
- **`Enter`**: executar comando selecionado ou aplicar tema ao vivo
- **`Esc`** ou clique fora do painel: fechar

## Desenvolvimento

Antes de mexer no visual (paleta, vidro, animação, temas ou preferências), leia **[docs/LAYOUT.md](docs/LAYOUT.md)**. Ele traz a anatomia da paleta, as regras que evitam bugs já corrigidos e como testar num GNOME Shell aninhado (`dev/nested.sh`), renderizar as preferências (`dev/prefs.sh`) e regenerar as imagens desta página (`dev/docs-images.sh`).

## Licença

MIT — veja [LICENSE](LICENSE).
