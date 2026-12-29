import Link from 'next/link';
import type { Metadata } from 'next';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatBRL } from '@/lib/format';

const description =
  'A taxa da Easy Ticket é de 2,5% sobre o preço do ingresso. Em um ingresso de R$ 100, são R$ 2,50. Veja quando ela aparece, como pagar e como receber o ingresso.';

export const metadata: Metadata = {
  title: 'Como funciona a taxa',
  description,
  alternates: { canonical: '/manifesto' },
  openGraph: { title: 'Como funciona a taxa da Easy Ticket', description, url: '/manifesto' },
};

const FEE_RATE = 0.025;
const EXAMPLE_PRICES = [40, 80, 200];

export default function ComoFuncionaATaxaPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main>
        <section className="light bg-accent text-accent-foreground">
          <div className="page-container py-10 sm:py-16">
            <h1 className="font-poster text-[48px] leading-[0.94] sm:text-[72px]">
              Como funciona a taxa
            </h1>
            <p className="mt-4 max-w-[60ch] text-lg sm:text-xl">
              A Easy Ticket cobra 2,5% sobre o preço do ingresso. A conta é esta:
            </p>

            {/* No celular é uma conta armada, com o total embaixo do traço; no
                desktop a mesma conta corre em uma linha. */}
            <dl className="mt-8 grid border-y-2 border-accent-foreground sm:mt-12 lg:grid-cols-[1fr_1fr_1.2fr]">
              <SumPart label="Ingresso" value="R$ 100,00" />
              <SumPart label="Taxa de 2,5%" sign="+" value="R$ 2,50" />
              <SumPart label="Você paga" sign="=" value="R$ 102,50" total />
            </dl>
          </div>
        </section>

        <div className="page-container pb-4">
          <Topic title="Em outros preços">
            <Table className="max-w-xl text-base tabular-nums sm:text-[17px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-0">Ingresso</TableHead>
                  <TableHead className="text-right">Taxa</TableHead>
                  <TableHead className="pr-0 text-right">Você paga</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {EXAMPLE_PRICES.map((price) => (
                  <TableRow key={price}>
                    <TableCell className="pl-0">{formatBRL(price)}</TableCell>
                    <TableCell className="text-right">{formatBRL(price * FEE_RATE)}</TableCell>
                    <TableCell className="pr-0 text-right font-semibold">
                      {formatBRL(price * (1 + FEE_RATE))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p>
              Se um evento tiver uma taxa diferente, a porcentagem dele aparece na página do evento.
            </p>
          </Topic>

          <Topic title="Quando ela aparece">
            <p>
              Na página do evento, assim que você escolhe o ingresso: o preço, a taxa e o total
              ficam em linhas separadas. A mesma conta aparece de novo na hora de pagar.
            </p>
            <p>
              Em alguns eventos, a empresa que processa o pagamento também cobra uma taxa. Nesse
              caso ela entra em uma linha própria, com o nome da empresa, na tela de pagamento.
            </p>
          </Topic>

          <Topic title="Como pagar">
            <p>
              Todos os eventos aceitam Pix. Alguns aceitam também cartão de crédito, à vista. As
              opções aparecem na tela de pagamento.
            </p>
            <p>
              Em parte dos eventos, o Pix vai direto para quem organiza. O ingresso é liberado
              quando essa pessoa confirma que recebeu.
            </p>
          </Topic>

          <Topic title="Como receber o ingresso">
            <p>
              Com o pagamento confirmado, o ingresso fica em{' '}
              <Link href="/meus-ingressos" className="font-medium underline underline-offset-4">
                Meus ingressos
              </Link>{' '}
              e também vai para o seu e-mail. Na entrada, mostre o QR Code no celular. Se preferir,
              baixe o PDF.
            </p>
          </Topic>

          <Topic title="Como passar para outra pessoa">
            <p>
              Abra o ingresso na sua conta, toque em transferir e informe o e-mail ou o CPF de quem
              vai receber. A pessoa precisa ter conta na Easy Ticket.
            </p>
            <p>
              Ela recebe um ingresso novo, com outro QR Code, e o seu deixa de valer. A transferência
              não pode ser desfeita.
            </p>
          </Topic>

          <div className="flex flex-wrap gap-3 border-t border-border py-10 sm:py-14">
            <Button asChild variant="accent" size="lg">
              <Link href="/eventos">Ver eventos</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/produtores">Quero vender ingressos</Link>
            </Button>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

function SumPart({
  label,
  sign,
  value,
  total,
}: {
  label: string;
  sign?: '+' | '=';
  value: string;
  total?: boolean;
}) {
  return (
    <div
      className={
        total
          ? 'flex items-baseline justify-between gap-4 border-t-2 border-accent-foreground py-4 lg:block lg:border-t-0 lg:py-7'
          : 'flex items-baseline justify-between gap-4 py-3 lg:block lg:py-7'
      }
    >
      <dt className={total ? 'text-[17px] font-bold sm:text-lg' : 'text-[17px] sm:text-lg'}>
        {label}
      </dt>
      <dd className="flex items-baseline gap-3 font-poster text-[40px] leading-none whitespace-nowrap tabular-nums sm:text-[56px] lg:mt-3 lg:gap-4 lg:text-[76px]">
        {sign && <span aria-hidden>{sign}</span>}
        {value}
      </dd>
    </div>
  );
}

function Topic({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 border-b border-border py-10 last-of-type:border-b-0 sm:py-14 lg:grid-cols-[1fr_2fr] lg:gap-16">
      <h2 className="font-poster text-4xl leading-none">{title}</h2>
      <div className="max-w-[62ch] space-y-4 text-[17px]">{children}</div>
    </section>
  );
}
