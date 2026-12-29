import Link from 'next/link';
import type { Metadata } from 'next';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Button } from '@/components/ui/button';

const description =
  'Venda ingressos com lotes, setores e combos, acompanhe os pedidos e leia os QR Codes na portaria pelo celular. A taxa é de 2,5%, somada ao total de quem compra.';

export const metadata: Metadata = {
  title: 'Venda ingressos do seu evento',
  description,
  alternates: { canonical: '/produtores' },
  openGraph: { title: 'Venda ingressos na Easy Ticket', description, url: '/produtores' },
};

const EMAIL = 'viniciusgbasilio@gmail.com';
const EMAIL_HREF = `mailto:${EMAIL}?subject=${encodeURIComponent('Quero vender na Easy Ticket')}`;

const SETUP = [
  {
    title: 'Setores',
    body: 'Separe as áreas do evento, como Pista e Camarote, cada uma com o próprio preço.',
  },
  {
    title: 'Lotes',
    body: 'Divida os ingressos em grupos, cada um com seu preço. Quando um lote acaba, o próximo entra à venda.',
  },
  {
    title: 'Combos',
    body: 'Venda vários ingressos juntos por um preço só. Cada pessoa do grupo recebe o seu.',
  },
  {
    title: 'Ingressos fora do site',
    body: 'Reserve lotes que só o painel vende, para cortesias e venda interna.',
  },
];

const SELLING = [
  {
    title: 'Pix ou cartão',
    body: 'Receba o Pix direto na sua chave e confirme cada pedido, ou use a Abacate Pay, que aceita Pix e cartão e confirma o pagamento sozinha.',
  },
  {
    title: 'Pedidos em uma lista',
    body: 'Veja quem comprou, quanto pagou e o que falta confirmar. Reenvie o ingresso por e-mail quando alguém pedir.',
  },
  {
    title: 'Venda por e-mail',
    body: 'Vendeu por fora do site? Informe o e-mail da pessoa e ela recebe o ingresso com QR Code.',
  },
  {
    title: 'Acesso para a equipe',
    body: 'A conta de equipe consulta os pedidos e procura compradores do evento.',
  },
];

export default function ProdutoresPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main>
        <section className="light bg-accent text-accent-foreground">
          <div className="page-container pt-10 pb-8 sm:pt-16 sm:pb-10">
            <h1 className="font-poster max-w-[15ch] text-[56px] leading-[0.92] sm:text-[88px] lg:text-[112px]">
              Venda os ingressos do seu evento
            </h1>
            <div className="mt-10 grid gap-8 border-t-2 border-accent-foreground pt-6 sm:mt-14 lg:grid-cols-[1fr_auto] lg:items-end">
              <p className="max-w-[48ch] text-lg sm:text-xl">
                Você cria o evento, acompanha as vendas e controla a entrada pelo celular. A taxa é
                de 2,5% e entra no total de quem compra.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <a href="#interesse">Quero vender</a>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="ghost"
                  className="border-accent-foreground hover:bg-accent-strong"
                >
                  <Link href="/manifesto">Entender a taxa</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        <FeatureGroup title="Monte a venda do seu jeito" items={SETUP} />
        <FeatureGroup title="Acompanhe cada pedido" items={SELLING} className="border-t border-border" />

        <section className="dark bg-background text-foreground dark:bg-card">
          <div className="page-container grid gap-8 py-14 sm:py-20 lg:grid-cols-2 lg:gap-16">
            <h2 className="font-poster text-[44px] leading-[0.95] sm:text-[64px]">
              A portaria funciona até sem internet
            </h2>
            <div className="max-w-[56ch] space-y-5 text-[17px]">
              <p>
                Abra a portaria no celular e aponte a câmera para o QR Code. A tela diz na hora se o
                ingresso vale, se já foi usado ou se é de outro evento.
              </p>
              <p>
                Se a conexão cair, a leitura continua com a lista de ingressos guardada no aparelho.
                As entradas são enviadas quando a internet volta.
              </p>
              <p className="text-muted-foreground">
                Para isso, abra a portaria com internet antes de liberar a entrada. Ingressos
                vendidos depois que a conexão cai não entram na lista guardada.
              </p>
            </div>
          </div>
        </section>

        <section className="page-container py-12 sm:py-16">
          <h2 className="font-poster text-4xl leading-none sm:text-5xl">Como começar</h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-3">
            {[
              ['Fale com a gente', 'Conte sobre o seu evento. Nós criamos o seu acesso ao painel.'],
              [
                'Crie o evento',
                'Preencha data, local, cartaz e ingressos. Ele fica como rascunho até você decidir.',
              ],
              ['Publique', 'O evento entra no site e você divulga o link da página.'],
            ].map(([title, body], i) => (
              <li key={title} className="border-t-2 border-foreground pt-4">
                <h3 className="text-xl font-bold">
                  {i + 1}. {title}
                </h3>
                <p className="mt-1.5 text-base text-muted-foreground">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="interesse" className="border-t border-border">
          <div className="page-container grid gap-8 py-12 sm:py-16 lg:grid-cols-2 lg:gap-16">
            <div>
              <h2 className="font-poster text-4xl leading-none sm:text-5xl">
                Conte sobre o seu evento
              </h2>
              <p className="mt-4 max-w-[46ch] text-[17px] text-muted-foreground">
                Diga o nome do evento, a data, a cidade e quantas pessoas você espera.
              </p>
            </div>
            <div>
              <Button asChild variant="accent" size="lg" className="max-sm:w-full">
                <a href={EMAIL_HREF}>Escrever um e-mail</a>
              </Button>
              <dl className="mt-6 space-y-3 text-[17px]">
                <div>
                  <dt className="text-[15px] text-muted-foreground">E-mail</dt>
                  <dd>
                    <a
                      href={`mailto:${EMAIL}`}
                      className="tap-target font-medium break-all underline underline-offset-4"
                    >
                      {EMAIL}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-[15px] text-muted-foreground">Telefone</dt>
                  <dd>
                    <a
                      href="tel:+5512983096471"
                      className="tap-target font-medium underline underline-offset-4"
                    >
                      (12) 98309-6471
                    </a>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function FeatureGroup({
  title,
  items,
  className,
}: {
  title: string;
  items: { title: string; body: string }[];
  className?: string;
}) {
  return (
    <section className={className}>
      <div className="page-container grid gap-8 py-12 sm:py-16 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <h2 className="font-poster text-4xl leading-none sm:text-5xl">{title}</h2>
        <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {items.map((item) => (
            <div key={item.title}>
              <dt className="text-xl font-bold">{item.title}</dt>
              <dd className="mt-1.5 text-base text-muted-foreground">{item.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
