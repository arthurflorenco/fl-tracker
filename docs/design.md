# Design

Tokens em `src/app/globals.css`. Não inventar cores novas: usar os tokens.

## Cores (tokens)

Estilo **vidro "à Apple"**: um fundo de cor suave e fixo (manchas pêssego, rosa e laranja em
`body::before`; no escuro, um brilho laranja), e por cima superfícies **translúcidas** (`dark2`/`dark3` em
rgba) com um fio de luz no contorno (`--sombra` = `shadow-suave`). Barras, topo e gavetas usam `.vidro`
(desfoque `backdrop-filter`; sem suporte, ficam com `--solido`). O que tem de ser opaco (tooltips) usa
`--solido` / `bg-solido`.
Antes: fundo cinza quente, cartões brancos muito arredondados com sombra suave, números grandes e finos,
pílulas (a ativa em "tinta" preta) e **uma** cor viva — laranja — só no essencial (botão principal,
relógio, o cartão principal de cada painel). Claro por defeito.

Os nomes vêm da versão escura original: `dark` = fundo, `dark2` = cartão, `dark3` = campo, `white` = texto.

| Token                       | Claro (padrão)    | Escuro            | Uso                                                 |
| --------------------------- | ----------------- | ----------------- | --------------------------------------------------- |
| `accent`                    | #F4511E           | #FF6A3D           | botão principal, relógio, cartão em destaque, links |
| `accent-dk`                 | #D8400F           | #F4511E           | hover                                               |
| `ink` / `on-ink`            | #151515 / branco  | #F5F5F5 / #111    | pílula ativa (dia, separador, menu)                 |
| `on-accent`                 | branco            | branco            | texto sobre laranja (em vez de `text-[#fff]`)       |
| `dark`                      | #ECEAE6           | #111111           | fundo da página                                     |
| `dark2`                     | #FFFFFF           | #1C1C1E           | cartões                                             |
| `dark3`                     | #F4F2EE           | #26262A           | campos, fichas, cartões secundários                 |
| `white`                     | #151515           | #F5F5F5           | texto                                               |
| `text-mid` / `text-dim`     | 64% / 42%         | 66% / 42%         | texto secundário                                    |
| `ok` / `danger`             | #2F8F4E / #D92D20 | #5FC27E / #FF5A4F | estados (usar pouco)                                |
| `--sombra` (`shadow-suave`) |                   |                   | sombra dos cartões                                  |

Raios: `--radius-card` 28px (cartões), `--radius-ctl` 16px (campos); botões, fichas e etiquetas em pílula
(`rounded-full`).

## Tipografia

Geist (pacote `geist`, servida pela app): `src/app/fonts.ts`. Títulos em frase normal (sem maiúsculas),
`font-medium`, `tracking-[-1px]`. Números grandes `font-light` + `tabular-nums`. Etiquetas: 11px, medium,
maiúsculas, `tracking-[1.2px]`, `text-text-dim`. O relógio do registo usa a Geist Pixel (`.numero-pixel`).

## Componentes (`src/components/ui`)

`Button`/`buttonClass` (pílula; variantes `primary | secondary | ghost | danger | ink`; tamanho `lg` para o modo tablet), `Card` (arredondado com sombra; `destaque` = cartão laranja), `Badge` (tons `neutro | destaque | ok | perigo | apagado`), `Field`/`Input`/`Select`/`Textarea`, `ProgressBar`, `PageHeader`, `Tabs`, `EmptyState` (logótipo em marca de água), `Logo` (símbolo, nome ou os dois; troca de cor com o tema), `Avatar`, `ThemeSwitch`.

Logótipo: o símbolo **Dobra** (um F em duas peças, com uma fenda diagonal) e o nome desenhado à medida, com o mesmo
corte nas pontas (`Logo`, recortes `icon | nome | full`). Sempre de uma só cor: `#151515` no claro, branco no escuro.
`scripts/gerar-icone.py` gera `src/app/icon.svg` e `src/app/apple-icon.png` (símbolo branco sobre laranja) a partir das
mesmas formas.

O logótipo da empresa cliente não aparece na barra lateral: é a "foto" de cada pessoa (`Avatar`, as pessoas não
põem fotos suas); sem logótipo, mostra as iniciais. Fica no Supabase Storage, nunca no repositório.

## Gráficos (`src/components/graficos/Graficos.tsx`)

shadcn/ui chart (Recharts) em `src/components/ui/shadcn/chart.tsx` — instalado com `components.json` (alias `ui` → `@/components/ui/shadcn`, para não colidir com os nossos `Card`/`Button`). **Não correr `shadcn init`** (reescreve o `globals.css`); para outro componente, `npx shadcn@latest add <nome>` e adaptar ao estilo (cantos arredondados).

- Usar os wrappers `GraficoArea`, `GraficoBarras` (agrupado, empilhado, horizontal, `sinal` = negativos a vermelho) e `GraficoDonut`, com `formato` `euro | horas | pct | numero`.
- Cores das séries (`CORES`): `accent`, `--serie-2` (cinza-escuro no claro, creme no escuro); barras com cantos arredondados, grelha tracejada, `text-mid`, `accent-dk`, `ok`; `danger` só para negativos/limites. As variáveis shadcn (`--color-border`, `--color-muted-foreground`…) estão mapeadas para os tokens em `@theme`.
- Cartões: `CartaoGrafico` e `Kpi` em `src/components/financeiro/Kpi.tsx`.

## Outros

- Por defeito segue o dispositivo (`prefers-color-scheme`); a pessoa pode fixar claro ou escuro (Auto | Claro | Escuro), guardado em `localStorage['fl-tema']`.
- Mobile-first: barra inferior flutuante em pílula no telemóvel/tablet vertical; lateral flutuante a partir de `lg`.
- No computador os ecrãs usam a largura toda (até 1600px): o registo e a presença passam a duas colunas. Alvos de toque grandes no modo registo (luvas).
- Etiquetas QR sempre preto sobre branco para impressão.

## Imagens

- `public/login.webp` (metade direita das páginas de entrada no computador): "Fachada geométrica refletindo um céu
  alaranjado ao pôr do sol", de **Yue WU** no Unsplash — https://unsplash.com/photos/u9Qs6QBI5_M (Licença Unsplash).
  Reduzida a 1200px e convertida para webp (~75 KB).

## Avisos e carregamento
- **Avisos** (`components/ui/Aviso.tsx`): pílula de vidro em baixo. Visto verde + "Enviado" quando a ação corre bem; "!" vermelho + "Não foi possível enviar" e o motivo quando falha (também sem rede). Todos os `<ActionForm>` mostram-no sozinhos; desliga-se com `aviso={false}` (login).
- **Carregamento** (`components/ui/Carregamento.tsx`, usado em `app/loading.tsx` e `app/admin/loading.tsx`): F/ a pulsar, frases que mudam (`t.carregamento.frases`) e barra laranja. Só aparece depois de 150 ms.
