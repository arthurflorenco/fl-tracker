# Design

Tokens em `src/app/globals.css`. Não inventar cores novas: usar os tokens.

## Telemóvel primeiro

A app usa-se sobretudo no telemóvel, muitas vezes com uma mão. Rever cada ecrã novo a 360 e 390 px antes do computador.

- **Cabeçalho baixo:** `PageHeader` esconde no telemóvel a `ajuda` (explicação da página) e o sobretítulo só de texto. Em `descricao` fica apenas informação (datas, cliente). A ação principal cabe ao lado do título ou enche a linha.
- **Tabelas:** classe `.tabela`; abaixo de 640 px cada linha passa a um bloco. Marcar as células com `data-titulo` (nome), `data-l={rótulo}`, `data-larga`, `data-acao` (canto direito) e `data-vazio` (esconder).
- **Filas de opções:** `<Desliza>`; a opção ativa fica à vista e a ponta desvanece quando há mais para o lado.
- **Toque:** alvos de 44 px ou mais. Ligações e botões só de texto levam `toque`, que alarga a zona sem mudar o desenho.
- **Campos** com letra de 16 px ou mais (menos do que isso faz o iPhone aumentar a página).
- **Grelhas** com colunas só a partir de `md`/`lg` levam sempre `grid-cols-1`; sem isso o conteúdo alarga a página.
- **Exportar** é só ícone; filtros e formulários secundários abrem com um toque ou têm um atalho no cabeçalho.

## Menos de cada vez

Cada ecrã de entrada responde a uma pergunta com **um** número grande; o resto fica a um toque.

- **Painel:** anel com o progresso médio, quatro indicadores, a próxima entrega com a capa, o que precisa de atenção (uma linha por obra) e as obras em barras. Os gráficos da empresa estão em Análise › Empresa.
- **Página da obra** (`VisaoObra`): a capa ao centro com o nome e "Registar horas"; de um lado o estado e os alertas, do outro os valores com barras. Os euros só aparecem à administração; as equipas veem as horas por etapa.
- **Relatório de horas:** quanto do tempo de presença já está lançado, pessoas e obras em barras; gráficos e tabelas em "Ver gráficos e tabelas".
- Componentes: `Anel`, `Barras`, `CapaObra` (a fotografia mais recente ou, sem fotografias, um desenho da fachada).

## Cores (tokens)

O estilo do website da FL Tracker, com superfícies de **vidro**: fundo névoa com papel quadriculado e grandes formas
geométricas em laranja claro (`components/layout/Fundo.tsx`, que mudam de sítio com a secção), e por cima cartões
**translúcidos** (`dark2`/`dark3` em rgba) com um fio de luz no contorno (`--sombra` = `shadow-suave`).

- `.vidro`: barras e topo. `.vidro-forte`: menus, gavetas e listas que abrem por cima de texto. `.vidro-barra`: barras do
  telemóvel. Sem suporte para `backdrop-filter`, ou com transparência reduzida, ficam com `--solido`.
- **Uma** cor viva, laranja: botão principal, relógio, opção escolhida e o cartão principal de cada painel. O texto sobre
  laranja é sempre tinta (`on-accent`); texto laranja usa `text-accent` (`--accent-txt`, mais escuro no claro).
- A pílula ativa do menu, dos separadores e dos filtros é tinta (`ink`).

Os nomes vêm da versão escura original: `dark` = fundo, `dark2` = cartão, `dark3` = campo, `white` = texto.

| Token         | Claro (padrão)            | Escuro                    | Uso                                          |
| ------------- | ------------------------- | ------------------------- | -------------------------------------------- |
| `accent`      | #F4511E                   | #FF6A3D                   | botão principal, relógio, cartão em destaque |
| `accent-txt`  | #B9370A                   | #FF8A63                   | texto e links laranja                        |
| `ink`         | #14110F                   | #F5F2EE                   | pílula ativa                                 |
| `on-ink`      | #FFFFFF                   | #14110F                   | texto sobre tinta                            |
| `on-accent`   | #14110F                   | igual                     | texto sobre laranja                          |
| `noite`       | #14110F                   | #2A2320                   | cartão escuro nos dois temas (`Card noite`)  |
| `dark`        | #EFEDEA                   | #14110F                   | fundo da página                              |
| `dark2`       | rgba(255, 255, 255, 0.58) | rgba(42, 36, 32, 0.62)    | cartões                                      |
| `dark3`       | rgba(255, 255, 255, 0.62) | rgba(255, 255, 255, 0.08) | campos, fichas                               |
| `vidro-forte` | rgba(253, 252, 250, 0.9)  | rgba(31, 27, 24, 0.92)    | menus, gavetas e listas                      |
| `linha-campo` | rgba(20, 17, 15, 0.24)    | rgba(255, 255, 255, 0.24) | contorno dos campos                          |
| `white`       | #14110F                   | #F5F2EE                   | texto                                        |
| `text-mid`    | rgba(20, 17, 15, 0.74)    | rgba(255, 255, 255, 0.74) | texto secundário                             |
| `text-dim`    | rgba(20, 17, 15, 0.62)    | rgba(255, 255, 255, 0.6)  | texto de apoio                               |
| `ok`          | #267840                   | #5FC27E                   | estado bom (usar pouco)                      |
| `danger`      | #C4241A                   | #FF7A70                   | problemas (usar pouco)                       |

Raios: `--radius-card` 28px (cartões), `--radius-ctl` 16px (campos); botões, fichas e etiquetas em pílula
(`rounded-full`).

## Tipografia

`src/app/fonts.ts`, servidas pela app. **Oxanium** 800 (`.titulo`, `.numero`, `h1`–`h3`; licença OFL) nos títulos e números
grandes, com `-0.035em`, como no website; **Geist** no texto. Etiquetas em frase normal, 13px, `font-medium`, `text-text-mid`:
sem maiúsculas espaçadas. Nada abaixo de 12px.

## Componentes (`src/components/ui`)

`Button`/`buttonClass` (pílula; variantes `primary | secondary | ghost | danger | ink`; tamanho `lg` para o modo tablet), `Card` (arredondado com sombra; `destaque` = cartão laranja, `noite` = cartão escuro), `Badge` (tons `neutro | destaque | ok | perigo | apagado`), `Field`/`Input`/`Select`/`Textarea`, `ProgressBar`, `PageHeader`, `Tabs`, `EmptyState` (logótipo em marca de água), `Logo` (símbolo, nome ou os dois; troca de cor com o tema), `Avatar`, `ThemeSwitch`.

- **Listas de opções** (`Select`): o desenho do website (lista flutuante, escolha em laranja com o símbolo). Por baixo há um
  `<select>` verdadeiro, por isso os formulários e o `onChange` não mudam. Nunca usar `<select>` diretamente.
- **Gaveta**: janela de vidro sobre um `<dialog>` nativo.
- **Anotar** (`components/anotar`): um só formulário para texto e fotografias. O botão está sempre à vista: no topo da barra
  lateral e no centro da barra do telemóvel. Dentro de uma obra já traz a obra escolhida.
- **Menu** (`components/layout/nav.ts`): grupos "Dia a dia", "Gestão" e "Empresa"; no telemóvel ficam os principais e o resto em "Mais".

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
