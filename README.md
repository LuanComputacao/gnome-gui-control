# GNOME GUI Control

Command Palette estilo VS Code para **GNOME Shell (42–44)** com estética **Apple Liquid Glass** (vidro translúcido, borda especular, desfoque gaussiano em tempo real via `Shell.BlurEffect` e animações orgânicas), controle nativo de janelas/workspaces e **6 temas Catppuccin** (3 claros e 3 escuros).

## Recursos

- **Command Palette centralizada**: abre no centro do monitor ativo (`Super + Shift + P` por padrão).
- **Apple Liquid Glass com animações**:
  - Superfície squircle (`28px`) com gradiente vítreo translúcido, borda especular superior e cápsula de busca (`999px`).
  - Desfoque gaussiano em tempo real (`Shell.BlurEffect`) com intensidade e opacidade configuráveis.
  - Animações fluidas (`Clutter.AnimationMode.EASE_OUT_BACK`) na abertura, fechamento, navegação e troca de tema.
- **Execução nativa (X11 e Wayland)**: manipula workspaces, janelas e monitores diretamente via APIs do Mutter/GNOME Shell (sem `xdotool`).
- **Leitura dinâmica de atalhos**: lê os atalhos reais configurados no `GSettings` (incluindo Pop Shell, quando instalado).
- **Troca de tema ao vivo**: alterne entre os 6 temas diretamente pela própria paleta ou pelas preferências da extensão.
- **Auto-atualização (Self-Update)**: comando `Sistema: Atualizar Extensão (GNOME GUI Control)` direto na listagem da paleta que consulta o último release no GitHub e atualiza a extensão automaticamente.

## Temas Catppuccin (6 variantes)

Baseados na [paleta oficial Catppuccin](https://catppuccin.com/palette/):

| Tema | Modo | Base | Mantle | Crust | Text | Accent |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Catppuccin Latte** | Claro | `#eff1f5` | `#e6e9ef` | `#dce0e8` | `#4c4f69` | `#1e66f5` |
| **Catppuccin Latte Mauve** | Claro | `#eff1f5` | `#e6e9ef` | `#dce0e8` | `#4c4f69` | `#8839ef` |
| **Catppuccin Latte Rose** | Claro | `#eff1f5` | `#e6e9ef` | `#dce0e8` | `#4c4f69` | `#ea76cb` |
| **Catppuccin Frappé** | Escuro | `#303446` | `#292c3c` | `#232634` | `#c6d0f5` | `#8caaee` |
| **Catppuccin Macchiato** | Escuro | `#24273a` | `#1e2030` | `#181926` | `#cad3f5` | `#b7bdf8` |
| **Catppuccin Mocha** | Escuro | `#1e1e2e` | `#181825` | `#11111b` | `#cdd6f4` | `#cba6f7` |

## Build e Instalação (local)

```bash
# 1. Compilar schema GSettings e gerar o pacote .zip
make pack

# 2. Instalar na sua sessão de usuário
make install
```

> **Importante (X11 — ex.: Pop!_OS, Ubuntu):** após o `make install`, reinicie o GNOME Shell primeiro com `Alt + F2`, digite `r` e pressione `Enter` para ele reconhecer a extensão. Só depois habilite:
```bash
make enable
```

Em Wayland, faça logout e login novamente antes de rodar `make enable`.

## Uso

- **`Super + Shift + P`**: abrir/fechar a Command Palette
- **`↑` / `↓`** (ou `Ctrl + P` / `Ctrl + N` / `Tab`): navegar
- **`Enter`**: executar comando selecionado (ou aplicar tema ao vivo)
- **`Esc`** ou clique fora: fechar

## Licença

MIT — veja [LICENSE](LICENSE).
