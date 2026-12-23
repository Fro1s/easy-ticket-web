import { EventsControllerListCategory } from '@/generated/api';

export type CategoryKey = 'TODOS' | keyof typeof EventsControllerListCategory;

export const CATEGORIES: { key: CategoryKey; label: string }[] = [
  { key: 'TODOS', label: 'Todos' },
  { key: 'SHOW', label: 'Shows' },
  { key: 'FESTIVAL', label: 'Festivais' },
  { key: 'BALADA', label: 'Baladas' },
  { key: 'INFANTIL', label: 'Infantil' },
  { key: 'TEATRO', label: 'Teatro' },
];
