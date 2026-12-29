# Design do Easy Ticket

A referência é o cartaz de show colado na rua: papel verde-limão, letra preta,
condensada e pesada. O resto da interface é branco, calmo e grande o bastante
para ler. A cor das páginas vem dos cartazes dos eventos.

## Cor

| Token | Uso |
| --- | --- |
| `background` / `foreground` | branco e preto; é a maior parte de tudo |
| `muted` / `muted-foreground` | fundo de apoio e texto secundário |
| `accent` | verde-limão da marca. **Só como fundo**, com texto `accent-foreground` |
| `accent-soft` | opção selecionada |
| `success`, `warning`, `destructive` (+ `-soft`) | situação; servem também como texto |
| `border` / `border-strong` | divisória / contorno de campo e controle |

Nunca use `text-accent`: limão sobre branco não dá para ler. Item selecionado
usa borda `foreground`. A pessoa escolhe o tema (claro, escuro ou
automático) no topo ou no menu do celular. Duas classes fixam um trecho nos dois
temas: `dark` no cabeçalho do painel, na portaria e nas faixas pretas, e `light`
em toda faixa de fundo limão. QR Code fica sempre em fundo branco com margem.

## Texto

- Uma família, Archivo. `font-poster` (condensada, 800) só em `h1` e títulos de
  seção de páginas públicas, de 36px para cima. Seções internas: `text-2xl font-bold`
  ou `text-xl font-bold`.
- Corpo de 15 a 17px. Nada abaixo de 14px (`text-sm`); 13px só dentro de `Badge`.
- Sem maiúsculas forçadas, sem fonte mono, sem itálico, sem `tracking-*`.
  Exceção: códigos que a pessoa digita ou confere usam `tabular-nums`.
- Números em coluna usam `tabular-nums`.

## Estrutura

- `page-container` para largura e margens; `PageHeader` no topo de cada página.
- Separe com espaço e linha (`border-t`), não com card. Card (`rounded-xl border`)
  só para algo que é um objeto: ingresso, resumo da compra, formulário isolado.
  Nunca card dentro de card.
- Raio: 8px (`rounded-lg`) em controles, 12px (`rounded-xl`) em objetos.
- Sem sombra, gradiente, brilho, desfoque ou rotação. Movimento só como resposta
  a uma ação.
- Uma ação principal (`variant="accent"`) por tela. As outras: `outline`/`ghost`.
- Listas de dados: `Table` no desktop e lista empilhada no celular.
- Alvo de toque de 44px no celular; nada pode rolar de lado na página.

## Componentes

shadcn em `components/ui`: `Button` (use `asChild` com `Link`), `Input`,
`Textarea`, `Select`, `Switch`, `RadioGroup`, `Field` (rótulo + dica + erro),
`Alert` (`destructive`, `success`, `warning`), `Badge`, `Dialog`, `DropdownMenu`,
`Tabs` (`variant="line"`), `Table`, `Skeleton`, `EventCard`.

Do projeto: `PageHeader`, `EmptyState`, `StatList`, `StatusBadge`, `FilterChips`,
`OfferPicker`, `SiteHeader`, `ProducerHeader`, `AuthShell`, `AccountMenu`.

Ícones: `lucide-react`, só quando ajudam a achar algo. Sem SVG solto na página.

## Escrita

- Frases curtas e diretas, como alguém explicando no balcão. Sem frase de efeito.
- O botão diz o que acontece: "Salvar alterações", "Copiar código Pix". O mesmo
  nome segue no aviso de sucesso ("Alterações salvas").
- Erro diz o que houve e o que fazer. Tela vazia diz o próximo passo.
- Sem `→`, sem ` · ` juntando dados e sem travessão em rótulo: use vírgula, linha
  nova ou duas colunas.
- Nada de número, prazo ou recurso que o sistema não garanta.
- Glossário: "ingresso" (não ticket), "Pix", "e-mail", "lote", "setor", "taxa",
  "entrar", "criar conta", "QR Code", "portaria".
