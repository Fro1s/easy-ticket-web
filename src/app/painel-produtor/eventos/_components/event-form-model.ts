import {
  CreateEventDtoCategory,
  CreateEventDtoPaymentProvider,
  CreateEventDtoPixKeyType,
} from '@/generated/api';

/** Campos que criar e editar evento têm em comum. */
export type EventFormValues = {
  title: string;
  artist: string;
  category: CreateEventDtoCategory;
  ageRating: string;
  posterUrl: string;
  description: string;
  venueId: string;
  startsDate: Date | undefined;
  startsTime: string;
  doorsDate: Date | undefined;
  doorsTime: string;
  provider: CreateEventDtoPaymentProvider;
  pixKey: string;
  pixKeyType: CreateEventDtoPixKeyType;
  pixHolderName: string;
  feePercent: string; // %
};

export const INITIAL_EVENT_FORM: EventFormValues = {
  title: '',
  artist: '',
  category: CreateEventDtoCategory.SHOW,
  ageRating: '0',
  posterUrl: '',
  description: '',
  venueId: '',
  startsDate: undefined,
  startsTime: '21:00',
  doorsDate: undefined,
  doorsTime: '19:00',
  provider: CreateEventDtoPaymentProvider.MANUAL_PIX,
  pixKey: '',
  pixKeyType: CreateEventDtoPixKeyType.CNPJ,
  pixHolderName: '',
  feePercent: '2.5',
};

/** `field` é o id do campo na página: liga o aviso ao lugar de corrigir. */
export type FormIssue = { field: string; message: string };

export type EventFieldsProps = {
  values: EventFormValues;
  onChange: (patch: Partial<EventFormValues>) => void;
  errorFor: (field: string) => string | undefined;
};

export function combineDateTime(date: Date | undefined, hhmm: string): string | null {
  if (!date) return null;
  if (!/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  const dt = new Date(date);
  dt.setHours(h, m, 0, 0);
  return dt.toISOString();
}

export function timeFromIso(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function validateEventForm(v: EventFormValues) {
  const issues: FormIssue[] = [];
  const add = (field: string, message: string) => issues.push({ field, message });

  if (!v.title.trim()) add('title', 'Informe o nome do evento.');
  if (!v.artist.trim()) add('artist', 'Informe o artista ou a atração.');
  if (!v.description.trim()) add('description', 'Escreva a descrição.');
  if (!v.posterUrl.trim()) add('posterUrl', 'Informe o link do cartaz.');

  const startsAt = combineDateTime(v.startsDate, v.startsTime);
  const doorsAt = combineDateTime(v.doorsDate, v.doorsTime);
  if (!startsAt) add('starts', 'Informe a data e a hora de início.');
  if (!doorsAt) add('doors', 'Informe a data e a hora de abertura dos portões.');
  if (startsAt && doorsAt && new Date(doorsAt) > new Date(startsAt)) {
    add('doors', 'A abertura dos portões precisa ser antes do início.');
  }
  if (!v.venueId) add('venueId', 'Escolha o local.');

  const feeNum = Number(v.feePercent);
  if (Number.isNaN(feeNum) || feeNum < 0 || feeNum > 50) {
    add('feePercent', 'A taxa precisa estar entre 0% e 50%.');
  }
  return { issues, startsAt, doorsAt };
}
