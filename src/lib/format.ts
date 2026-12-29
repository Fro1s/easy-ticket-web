const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatBRL(value: number): string {
  return currencyFormatter.format(value);
}

export function formatBRLFromCents(cents: number): string {
  return currencyFormatter.format(cents / 100);
}

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

/** "Sex, 14 de ago" */
export function formatEventDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const text = dateFormatter.format(d).replace(/\./g, '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

const longDateFormatter = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** "Sexta-feira, 14 de agosto de 2026" */
export function formatEventDateLong(date: Date | string): string {
  const text = longDateFormatter.format(typeof date === 'string' ? new Date(date) : date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}
