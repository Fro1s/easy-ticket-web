'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** Busca de eventos por nome e cidade. Use `key` para reiniciar com novos valores. */
export function EventSearch({
  initialQuery = '',
  initialCity = '',
  onSearch,
}: {
  initialQuery?: string;
  initialCity?: string;
  onSearch: (values: { q: string; cidade: string }) => void;
}) {
  const [query, setQuery] = React.useState(initialQuery);
  const [city, setCity] = React.useState(initialCity);
  const id = React.useId();

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch({ q: query.trim(), cidade: city.trim() });
      }}
      className="grid gap-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] sm:items-end"
    >
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-q`}>Evento ou artista</Label>
        <Input
          id={`${id}-q`}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-city`}>Cidade</Label>
        <Input id={`${id}-city`} value={city} onChange={(e) => setCity(e.target.value)} />
      </div>
      <Button type="submit">Buscar</Button>
    </form>
  );
}
