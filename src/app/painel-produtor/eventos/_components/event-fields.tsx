'use client';

import {
  CreateEventDtoCategory,
  CreateEventDtoPaymentProvider,
  CreateEventDtoPixKeyType,
} from '@/generated/api';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { PIX_KEY_TYPE_PT } from '@/lib/i18n';
import { posterStyle } from '@/lib/poster';
import { cn } from '@/lib/utils';
import { DateTimeField } from './date-time-field';
import type { EventFieldsProps } from './event-form-model';
import { FormSection } from './form-layout';

const CATEGORY_LABEL: Record<CreateEventDtoCategory, string> = {
  SHOW: 'Show',
  FESTIVAL: 'Festival',
  BALADA: 'Balada',
  INFANTIL: 'Infantil',
  TEATRO: 'Teatro',
};
const CATEGORY_ITEMS = Object.values(CreateEventDtoCategory).map((c) => ({
  value: c,
  label: CATEGORY_LABEL[c] ?? c,
}));
const PIX_KEY_TYPE_ITEMS = Object.values(CreateEventDtoPixKeyType).map((t) => ({
  value: t,
  label: PIX_KEY_TYPE_PT[t] ?? t,
}));

const PROVIDERS = [
  {
    value: CreateEventDtoPaymentProvider.MANUAL_PIX,
    title: 'Pix na sua chave',
    body: 'Quem compra faz o Pix direto para você. Você confere o pagamento e confirma o pedido no painel.',
  },
  {
    value: CreateEventDtoPaymentProvider.ABACATE_PAY,
    title: 'Abacate Pay',
    body: 'Aceita Pix e cartão, e o pedido é confirmado sozinho. A taxa da Abacate Pay é somada ao total de quem compra.',
  },
] as const;

export function AboutSection({ values, onChange, errorFor }: EventFieldsProps) {
  return (
    <FormSection
      title="Sobre o evento"
      description={<p>É o que as pessoas leem na página do evento antes de comprar.</p>}
    >
      <Field label="Nome do evento" htmlFor="title" error={errorFor('title')}>
        <Input
          id="title"
          value={values.title}
          onChange={(e) => onChange({ title: e.target.value })}
          aria-invalid={errorFor('title') ? true : undefined}
          maxLength={200}
          required
        />
      </Field>

      <Field label="Artista ou atração" htmlFor="artist" error={errorFor('artist')}>
        <Input
          id="artist"
          value={values.artist}
          onChange={(e) => onChange({ artist: e.target.value })}
          aria-invalid={errorFor('artist') ? true : undefined}
          maxLength={200}
          required
        />
      </Field>

      <div className="grid gap-6 sm:grid-cols-2 sm:gap-4">
        <Field label="Tipo de evento" htmlFor="category">
          <Select
            value={values.category}
            onValueChange={(v) => v && onChange({ category: v })}
            items={CATEGORY_ITEMS}
          >
            <SelectTrigger id="category" className="sm:data-[size=default]:h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORY_ITEMS.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Idade mínima" htmlFor="ageRating" hint="Use 0 se a entrada for livre.">
          <Input
            id="ageRating"
            type="number"
            inputMode="numeric"
            min={0}
            max={21}
            value={values.ageRating}
            onChange={(e) => onChange({ ageRating: e.target.value })}
            required
          />
        </Field>
      </div>

      <Field
        label="Descrição"
        htmlFor="description"
        error={errorFor('description')}
        hint="Conte a programação e o que a pessoa precisa saber para ir."
      >
        <Textarea
          id="description"
          value={values.description}
          onChange={(e) => onChange({ description: e.target.value })}
          aria-invalid={errorFor('description') ? true : undefined}
          required
          maxLength={5000}
          rows={4}
        />
      </Field>

      <PosterField values={values} onChange={onChange} errorFor={errorFor} />
    </FormSection>
  );
}

function PosterField({ values, onChange, errorFor }: EventFieldsProps) {
  const url = values.posterUrl.trim();
  // Texto pela metade ainda não é imagem nem gradiente: não há o que mostrar.
  const hasPreview = /^(https?:\/\/.+|\/.+|[\w-]*gradient\(.+\))/.test(url);
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:gap-6">
      <Field
        label="Link do cartaz"
        htmlFor="posterUrl"
        error={errorFor('posterUrl')}
        hint="Cole o endereço de uma imagem em pé, na proporção 3 por 4, começando com https://. Um gradiente CSS também funciona."
        className="min-w-0 flex-1"
      >
        <Input
          id="posterUrl"
          value={values.posterUrl}
          onChange={(e) => onChange({ posterUrl: e.target.value })}
          aria-invalid={errorFor('posterUrl') ? true : undefined}
          placeholder="https://"
          autoComplete="off"
          maxLength={500}
          required
        />
      </Field>
      {hasPreview && (
        <div className="w-40 shrink-0">
          <p className="text-[15px] font-medium">Prévia do cartaz</p>
          <div
            role="img"
            aria-label="Prévia do cartaz"
            className="mt-1.5 aspect-[3/4] rounded-lg border border-border bg-muted"
            style={posterStyle(url)}
          />
        </div>
      )}
    </div>
  );
}

type VenueOption = {
  id: string;
  name: string;
  city: string;
  state: string;
  capacity?: number;
};

export function WhenWhereSection({
  values,
  onChange,
  errorFor,
  venues,
  venueAction,
}: EventFieldsProps & { venues: VenueOption[]; venueAction?: React.ReactNode }) {
  const items = venues.map((v) => ({
    value: v.id,
    label: `${v.name}, ${v.city}/${v.state}${
      v.capacity ? ` (até ${v.capacity.toLocaleString('pt-BR')} pessoas)` : ''
    }`,
  }));
  return (
    <FormSection
      title="Data e local"
      description={
        <p>Os portões podem abrir antes do início, para dar tempo de todos entrarem.</p>
      }
    >
      <DateTimeField
        id="doors"
        label="Abertura dos portões"
        error={errorFor('doors')}
        date={values.doorsDate}
        setDate={(doorsDate) => onChange({ doorsDate })}
        time={values.doorsTime}
        setTime={(doorsTime) => onChange({ doorsTime })}
      />
      <DateTimeField
        id="starts"
        label="Início do evento"
        error={errorFor('starts')}
        date={values.startsDate}
        setDate={(startsDate) => onChange({ startsDate })}
        time={values.startsTime}
        setTime={(startsTime) => onChange({ startsTime })}
      />
      <div>
        <Field label="Local" htmlFor="venueId" error={errorFor('venueId')}>
          <Select
            value={values.venueId}
            onValueChange={(v) => v && onChange({ venueId: v })}
            items={items}
          >
            <SelectTrigger
              id="venueId"
              aria-invalid={errorFor('venueId') ? true : undefined}
              className="min-w-0 sm:data-[size=default]:h-11"
            >
              <SelectValue placeholder="Escolha o local" />
            </SelectTrigger>
            <SelectContent>
              {items.map((v) => (
                <SelectItem key={v.value} value={v.value}>
                  {v.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {venueAction && <div className="mt-3">{venueAction}</div>}
      </div>
    </FormSection>
  );
}

export function PaymentSection({
  values,
  onChange,
  errorFor,
  isAdmin,
  payoutLocked = false,
  children,
}: EventFieldsProps & {
  isAdmin: boolean;
  /** Evento já publicado: chave e forma de recebimento não mudam mais. */
  payoutLocked?: boolean;
  children?: React.ReactNode;
}) {
  const isManualPix = values.provider === CreateEventDtoPaymentProvider.MANUAL_PIX;
  return (
    <FormSection
      title="Recebimento"
      description={<p>Como o dinheiro das vendas chega até você.</p>}
    >
      {payoutLocked ? (
        <div className="space-y-1 text-base">
          <p className="font-semibold">
            {PROVIDERS.find((p) => p.value === values.provider)?.title}
          </p>
          {values.pixKey && <p className="break-all">Chave Pix: {values.pixKey}</p>}
          {values.pixHolderName && <p>Nome de quem recebe: {values.pixHolderName}</p>}
          <p className="pt-1 text-[15px] text-muted-foreground">
            Estes dados não podem ser alterados depois que o evento é publicado.
          </p>
        </div>
      ) : (
      <RadioGroup
        aria-label="Forma de recebimento"
        value={values.provider}
        onValueChange={(v) => onChange({ provider: v as CreateEventDtoPaymentProvider })}
        className="gap-3"
      >
        {PROVIDERS.map((p) => (
          <label
            key={p.value}
            className={cn(
              'flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors',
              values.provider === p.value
                ? 'border-foreground bg-accent-soft ring-1 ring-foreground'
                : 'border-border-strong hover:border-foreground',
            )}
          >
            <RadioGroupItem value={p.value} className="mt-0.5" />
            <span>
              <span className="block text-base font-semibold">{p.title}</span>
              <span className="mt-0.5 block text-[15px] text-muted-foreground">{p.body}</span>
            </span>
          </label>
        ))}
      </RadioGroup>
      )}

      {children}

      {!payoutLocked && (
        <>
      {!isManualPix && (
        <p className="text-[15px] text-muted-foreground">
          A chave Pix abaixo é opcional. Ela só é usada quando sua equipe vende por e-mail, pelo
          painel.
        </p>
      )}
      <div className="grid gap-6 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4">
        <Field label="Tipo de chave" htmlFor="pixKeyType">
          <Select
            value={values.pixKeyType}
            onValueChange={(v) => v && onChange({ pixKeyType: v })}
            items={PIX_KEY_TYPE_ITEMS}
          >
            <SelectTrigger id="pixKeyType" className="sm:data-[size=default]:h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PIX_KEY_TYPE_ITEMS.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field
          label={isManualPix ? 'Chave Pix' : 'Chave Pix (opcional)'}
          htmlFor="pixKey"
          error={errorFor('pixKey')}
        >
          <Input
            id="pixKey"
            value={values.pixKey}
            onChange={(e) => onChange({ pixKey: e.target.value })}
            aria-invalid={errorFor('pixKey') ? true : undefined}
            autoComplete="off"
            required={isManualPix}
          />
        </Field>
      </div>
      <Field
        label={isManualPix ? 'Nome de quem recebe' : 'Nome de quem recebe (opcional)'}
        htmlFor="pixHolderName"
        error={errorFor('pixHolderName')}
        hint="Escreva como está na conta do banco. Esse nome vai no QR Code do Pix."
      >
        <Input
          id="pixHolderName"
          value={values.pixHolderName}
          onChange={(e) => onChange({ pixHolderName: e.target.value })}
          aria-invalid={errorFor('pixHolderName') ? true : undefined}
          required={isManualPix}
        />
      </Field>
        </>
      )}

      {/* A API só aceita a taxa vinda do ADMIN e ignora a do produtor: para ele
          o valor é informação, não campo. */}
      {isAdmin ? (
        <Field
          label="Taxa da Easy Ticket (%)"
          htmlFor="feePercent"
          error={errorFor('feePercent')}
          hint="O padrão é 2,5%. Use 0 para um evento sem taxa."
          className="sm:max-w-xs"
        >
          <Input
            id="feePercent"
            type="number"
            inputMode="decimal"
            min={0}
            max={50}
            step={0.01}
            value={values.feePercent}
            onChange={(e) => onChange({ feePercent: e.target.value })}
            aria-invalid={errorFor('feePercent') ? true : undefined}
          />
        </Field>
      ) : (
        <p className="text-[15px]">
          <span className="font-medium">
            Taxa da Easy Ticket:{' '}
            {Number(values.feePercent).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%.
          </span>{' '}
          <span className="text-muted-foreground">
            Ela é somada ao preço do ingresso no total de quem compra.
          </span>
        </p>
      )}
    </FormSection>
  );
}
