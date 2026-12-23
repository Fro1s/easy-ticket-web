'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import {
  Camera,
  ChevronLeft,
  CircleCheck,
  CircleX,
  Search,
  TriangleAlert,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { RoleGate } from '@/components/role-gate';
import { Button } from '@/components/ui/button';
import { useProducerControllerGetEvent } from '@/generated/api';
import { customInstance } from '@/lib/api';
import { cn } from '@/lib/utils';
import { ticketLabel } from '@/lib/sector-label';
import {
  applyLocalValidation,
  buildState,
  loadState,
  saveState,
  sha256Hex,
  type PortariaState,
} from '@/lib/portaria-offline';

interface ValidateTicketResponse {
  ok: boolean;
  ticket?: {
    shortCode: string;
    sectorName: string;
    batchName: string | null;
    sectorColor: string;
    holderFirstName: string;
    validatedAt: string;
  };
}

type FeedbackKind =
  | { kind: 'idle' }
  | {
      kind: 'success';
      shortCode: string;
      sectorName: string;
      batchName: string | null;
      sectorColor: string;
      holderFirstName: string;
    }
  | { kind: 'already_used'; usedAt: string }
  | { kind: 'wrong_event' }
  | { kind: 'not_found' }
  | { kind: 'invalid_status' }
  | { kind: 'network_error' };

function fmtTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/** Motivo da recusa, numa frase que o operador pode repetir para a pessoa. */
function denialReason(feedback: FeedbackKind): string | null {
  switch (feedback.kind) {
    case 'already_used':
      return feedback.usedAt
        ? `Este ingresso já foi usado às ${fmtTime(feedback.usedAt)}`
        : 'Este ingresso já foi usado';
    case 'wrong_event':
      return 'Este ingresso é de outro evento';
    case 'not_found':
      return 'Ingresso não encontrado';
    case 'invalid_status':
      return 'Este ingresso foi reembolsado ou transferido';
    default:
      return null;
  }
}

/**
 * Resposta da leitura. Ocupa todo o espaço abaixo da câmera para ser entendida
 * de relance: cor, ícone e frase dizem sempre a mesma coisa.
 *
 * A recusa fica FORA de `.dark` de propósito: lá o `destructive` é um rosa claro
 * para texto, e aqui ele precisa ser o vermelho forte de fundo.
 */
function FeedbackPanel({
  feedback,
  sessionCount,
}: {
  feedback: FeedbackKind;
  sessionCount: number;
}) {
  const base = 'flex flex-1 flex-col items-center justify-center px-5 py-5 text-center';
  const reason = denialReason(feedback);

  if (feedback.kind === 'success') {
    return (
      <div className={cn(base, 'bg-accent text-accent-foreground')}>
        <CircleCheck className="size-16" strokeWidth={2.5} aria-hidden />
        <p className="mt-2 text-5xl leading-none font-extrabold">Pode entrar</p>
        <p className="mt-4 text-3xl leading-tight font-bold break-words">
          {feedback.holderFirstName}
        </p>
        <p className="mt-2 flex items-center gap-2 text-xl">
          <span
            className="size-4 shrink-0 rounded-full border border-accent-foreground"
            style={{ backgroundColor: feedback.sectorColor }}
            aria-hidden
          />
          {ticketLabel(feedback.batchName, feedback.sectorName)}
        </p>
        <p className="mt-1 text-base tabular-nums">{feedback.shortCode}</p>
      </div>
    );
  }

  if (reason) {
    return (
      <div className={cn(base, 'bg-destructive text-white')}>
        <CircleX className="size-16" strokeWidth={2.5} aria-hidden />
        <p className="mt-2 text-5xl leading-none font-extrabold">Não liberar</p>
        <p className="mt-4 max-w-[22ch] text-2xl leading-tight font-semibold">{reason}</p>
      </div>
    );
  }

  if (feedback.kind === 'network_error') {
    return (
      <div className={cn(base, 'dark border-y-4 border-warning bg-warning-soft text-warning')}>
        <TriangleAlert className="size-16" strokeWidth={2.5} aria-hidden />
        <p className="mt-2 text-4xl leading-none font-extrabold">Não deu para conferir</p>
        <p className="mt-4 max-w-[24ch] text-xl leading-snug">
          Sem conexão. Aponte a câmera para o ingresso de novo.
        </p>
      </div>
    );
  }

  return (
    <div className={cn(base, 'dark bg-background text-foreground')}>
      <p className="text-2xl font-bold">Aponte para o QR Code</p>
      <p className="mt-2 text-[17px] text-muted-foreground">A resposta aparece aqui.</p>
      {sessionCount > 0 && (
        <p className="mt-4 text-[17px] tabular-nums">
          {sessionCount === 1 ? '1 entrada' : `${sessionCount} entradas`} por este aparelho
        </p>
      )}
    </div>
  );
}

interface ScannerProps {
  onScan: (token: string) => void;
}

/**
 * Self-contained QR scanner. Mounts only after the role gate validates the user,
 * which guarantees the <video> element is in the DOM when init() runs.
 * Requires an explicit user click to start the camera — Safari/iOS only attaches
 * camera streams reliably in response to a user gesture.
 */
function Scanner({ onScan }: ScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const readerRef = useRef<{ reset: () => void } | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [starting, setStarting] = useState(false);

  const start = useCallback(async () => {
    if (!videoRef.current) {
      setCameraError('Vídeo não inicializado. Recarregue a página.');
      return;
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraError(
        'Câmera indisponível neste navegador. Use Chrome ou Safari recente, e abra pelo HTTPS.',
      );
      return;
    }

    setStarting(true);
    setCameraError(null);

    try {
      const { BrowserMultiFormatReader } = await import('@zxing/library');
      const reader = new BrowserMultiFormatReader();
      readerRef.current = { reset: () => reader.reset() };

      const constraints: MediaStreamConstraints = {
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      };

      await reader.decodeFromConstraints(
        constraints,
        videoRef.current,
        (result) => {
          if (result) onScan(result.getText());
        },
      );
      setStarted(true);
    } catch (e) {
      console.error('[portaria] camera init error', e);
      const err = e as { name?: string; message?: string };
      if (err?.name === 'NotAllowedError') {
        setCameraError(
          'Permissão da câmera negada. Habilite nas configurações do navegador e recarregue a página.',
        );
      } else if (err?.name === 'NotFoundError') {
        setCameraError('Nenhuma câmera encontrada neste dispositivo.');
      } else if (err?.name === 'NotReadableError') {
        setCameraError(
          'Câmera em uso por outro app. Feche os outros apps e tente de novo.',
        );
      } else if (err?.name === 'OverconstrainedError') {
        // Retry without facingMode constraint — some devices (front-only laptops) reject it.
        try {
          const { BrowserMultiFormatReader } = await import('@zxing/library');
          const reader = new BrowserMultiFormatReader();
          readerRef.current = { reset: () => reader.reset() };
          await reader.decodeFromConstraints(
            { audio: false, video: true },
            videoRef.current!,
            (result) => {
              if (result) onScan(result.getText());
            },
          );
          setStarted(true);
        } catch (retryErr) {
          setCameraError(
            (retryErr as Error)?.message ?? 'Falha ao iniciar a câmera.',
          );
        }
      } else {
        setCameraError(err?.message ?? 'Falha ao iniciar a câmera.');
      }
    } finally {
      setStarting(false);
    }
  }, [onScan]);

  useEffect(() => {
    return () => {
      readerRef.current?.reset();
    };
  }, []);

  return (
    <div className="dark relative aspect-square max-h-[38dvh] w-full overflow-hidden bg-black text-foreground md:aspect-auto md:max-h-none md:w-1/2">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="absolute inset-0 h-full w-full object-cover"
      />

      {cameraError && (
        <div
          role="alert"
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background p-4 text-center"
        >
          <TriangleAlert className="size-10 text-warning" aria-hidden />
          <p className="max-w-xs text-[17px]">{cameraError}</p>
          <Button
            type="button"
            variant="accent"
            size="lg"
            onClick={() => {
              setCameraError(null);
              void start();
            }}
          >
            Tentar de novo
          </Button>
        </div>
      )}

      {!started && !cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-muted p-4 text-center">
          <Camera className="size-12" aria-hidden />
          <p className="max-w-xs text-[17px]">
            Ligue a câmera para ler os ingressos. O navegador vai pedir permissão.
          </p>
          <Button
            type="button"
            variant="accent"
            size="lg"
            onClick={() => void start()}
            disabled={starting}
          >
            {starting ? 'Abrindo câmera…' : 'Ligar câmera'}
          </Button>
        </div>
      )}

      {started && !cameraError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative size-56">
            <div className="absolute top-0 left-0 size-10 border-t-4 border-l-4 border-accent" />
            <div className="absolute top-0 right-0 size-10 border-t-4 border-r-4 border-accent" />
            <div className="absolute bottom-0 left-0 size-10 border-b-4 border-l-4 border-accent" />
            <div className="absolute right-0 bottom-0 size-10 border-r-4 border-b-4 border-accent" />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Situação da internet, sempre à vista. Precisa aparecer JUSTAMENTE no celular:
 * é a única confirmação que o operador tem, na porta do evento, de que a lista
 * de ingressos está salva antes de perder a rede.
 */
function ConnectionStatus({
  isOffline,
  offlineReady,
  pendingCount,
  conflictCount,
}: {
  isOffline: boolean;
  offlineReady: boolean;
  pendingCount: number;
  conflictCount: number;
}) {
  const text = isOffline
    ? offlineReady
      ? 'Sem internet. A leitura continua.'
      : 'Sem internet. Não dá para conferir ingressos agora.'
    : offlineReady
      ? 'Se a internet cair, a leitura continua.'
      : 'Ainda não funciona sem internet.';
  const Icon = isOffline ? WifiOff : Wifi;

  return (
    <div
      role="status"
      className={cn(
        'dark space-y-1 px-4 py-2.5 text-[15px] leading-snug',
        isOffline ? 'bg-warning-soft text-warning' : 'border-y border-border bg-background text-foreground',
      )}
    >
      <p className="flex items-center gap-2 font-medium">
        <Icon className="size-5 shrink-0" aria-hidden />
        {text}
      </p>
      {pendingCount > 0 && (
        <p>
          {pendingCount === 1
            ? '1 entrada feita sem internet ainda não foi enviada.'
            : `${pendingCount} entradas feitas sem internet ainda não foram enviadas.`}
        </p>
      )}
      {conflictCount > 0 && (
        <p className="font-medium text-destructive">
          {conflictCount === 1
            ? '1 ingresso liberado sem internet já tinha sido usado.'
            : `${conflictCount} ingressos liberados sem internet já tinham sido usados.`}
        </p>
      )}
    </div>
  );
}

export default function PortariaPage() {
  const { slug } = useParams<{ slug: string }>();

  const lastScannedRef = useRef<{ token: string; at: number } | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const consecutiveFailRef = useRef(0);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mutateRef = useRef<typeof validateMutation.mutateAsync | null>(null);

  const [feedback, setFeedback] = useState<FeedbackKind>({ kind: 'idle' });
  const [sessionCount, setSessionCount] = useState(0);
  const [isOffline, setIsOffline] = useState(false);

  const stateRef = useRef<PortariaState | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [conflictCount, setConflictCount] = useState(0);
  const [offlineReady, setOfflineReady] = useState(false);
  const eventIdRef = useRef<string | null>(null);
  const syncingRef = useRef(false);

  // Poll the event KPIs so multiple check-in lanes converge on the same
  // validated count within a few seconds (each device otherwise only saw its
  // own scans). Interim measure until a per-event realtime push (SSE) lands.
  // Pausado no modo offline: sem rede o polling só acumularia falhas, e a
  // contagem local segue valendo até a sincronização.
  const { data: eventRes, refetch: refetchEvent } = useProducerControllerGetEvent(
    slug,
    { query: { refetchInterval: isOffline ? false : 3000 } },
  );
  const totalTickets =
    (eventRes as { data?: { kpis?: { ticketsSold?: number } } })?.data?.kpis
      ?.ticketsSold ?? '?';
  const validatedCount =
    (eventRes as { data?: { kpis?: { ticketsValidated?: number } } })?.data?.kpis
      ?.ticketsValidated ?? 0;

  const eventTitle = (eventRes as { data?: { title?: string } })?.data?.title;

  const validateMutation = useMutation({
    mutationFn: (qrToken: string) =>
      customInstance<{ data: ValidateTicketResponse; status: number }>(
        '/api/v1/producer/tickets/validate',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ qrToken }),
        },
      ),
  });

  useEffect(() => {
    mutateRef.current = validateMutation.mutateAsync;
  });

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      // 1. estado salvo primeiro: se abrir já sem rede, ainda funciona
      const saved = await loadState(slug);
      if (saved && !cancelled) {
        stateRef.current = saved;
        setPendingCount(saved.pending.length);
        setOfflineReady(true);
      }
      // 2. manifest fresco quando houver rede
      try {
        const res = await customInstance<{
          data: {
            eventId: string;
            generatedAt: string;
            tickets: Parameters<typeof buildState>[0];
          };
        }>(`/api/v1/producer/events/${slug}/portaria-manifest`);
        if (cancelled) return;
        eventIdRef.current = res.data.eventId;
        const fresh = buildState(
          res.data.tickets,
          stateRef.current?.pending ?? [],
        );
        stateRef.current = fresh;
        await saveState(slug, fresh);
        setPendingCount(fresh.pending.length);
        setOfflineReady(true);
      } catch {
        // sem rede no bootstrap: segue com o estado salvo (se houver)
      }
    }
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  function primeAudio() {
    if (!audioCtxRef.current) audioCtxRef.current = new AudioContext();
  }

  function playBeep(type: 'success' | 'error' | 'warn') {
    try {
      if (!audioCtxRef.current) audioCtxRef.current = new AudioContext();
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = type === 'success' ? 880 : type === 'error' ? 220 : 440;
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.25);
    } catch {}
  }

  function scheduleAutoDismiss() {
    if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    dismissTimerRef.current = setTimeout(() => setFeedback({ kind: 'idle' }), 3000);
  }

  const handleScan = useCallback(async (token: string) => {
    const now = Date.now();
    if (
      lastScannedRef.current?.token === token &&
      now - lastScannedRef.current.at < 3000
    ) {
      return;
    }
    lastScannedRef.current = { token, at: now };

    if (!mutateRef.current) return;

    try {
      const res = await mutateRef.current(token);
      consecutiveFailRef.current = 0;
      setIsOffline(false);
      const t = res.data.ticket!;
      setSessionCount((c) => c + 1);

      const localState = stateRef.current;
      if (localState) {
        const hash = await sha256Hex(token);
        const known = localState.byHash[hash];
        if (known && known.status === 'VALID') {
          const next = {
            ...localState,
            byHash: {
              ...localState.byHash,
              [hash]: { ...known, status: 'USED', usedAt: new Date().toISOString() },
            },
          };
          stateRef.current = next;
          void saveState(slug, next);
        }
      }

      void refetchEvent();
      setFeedback({
        kind: 'success',
        shortCode: t.shortCode,
        sectorName: t.sectorName,
        batchName: t.batchName ?? null,
        sectorColor: t.sectorColor,
        holderFirstName: t.holderFirstName,
      });
      playBeep('success');
    } catch (err: unknown) {
      const axiosErr = err as {
        response?: { status?: number; data?: { reason?: string; usedAt?: string } };
      };
      const status = axiosErr?.response?.status;
      const body = axiosErr?.response?.data;

      if (!status) {
        // servidor inalcançável → valida contra o manifest local
        const local = stateRef.current;
        if (!local) {
          consecutiveFailRef.current++;
          if (consecutiveFailRef.current >= 3) setIsOffline(true);
          setFeedback({ kind: 'network_error' });
          playBeep('warn');
        } else {
          setIsOffline(true);
          const hash = await sha256Hex(token);
          const { state: next, result } = applyLocalValidation(
            local,
            hash,
            new Date().toISOString(),
          );
          stateRef.current = next;
          void saveState(slug, next);
          setPendingCount(next.pending.length);
          if (result.kind === 'success') {
            setSessionCount((c) => c + 1);
            setFeedback({
              kind: 'success',
              shortCode: result.ticket.shortCode,
              sectorName: result.ticket.sectorName,
              batchName: result.ticket.batchName,
              sectorColor: result.ticket.sectorColor,
              holderFirstName: result.ticket.holderFirstName,
            });
            playBeep('success');
          } else if (result.kind === 'already_used') {
            setFeedback({ kind: 'already_used', usedAt: result.usedAt ?? '' });
            playBeep('error');
          } else if (result.kind === 'not_found') {
            setFeedback({ kind: 'not_found' });
            playBeep('error');
          } else {
            setFeedback({ kind: 'invalid_status' });
            playBeep('warn');
          }
        }
      } else {
        consecutiveFailRef.current = 0;
        setIsOffline(false);
        if (status === 409) {
          setFeedback({ kind: 'already_used', usedAt: body?.usedAt ?? '' });
          playBeep('error');
        } else if (status === 403) {
          setFeedback({ kind: 'wrong_event' });
          playBeep('warn');
        } else if (status === 404) {
          setFeedback({ kind: 'not_found' });
          playBeep('error');
        } else {
          setFeedback({ kind: 'invalid_status' });
          playBeep('warn');
        }
      }
    }

    scheduleAutoDismiss();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    };
  }, []);

  useEffect(() => {
    async function syncPending() {
      const local = stateRef.current;
      const eventId = eventIdRef.current;
      if (!local || !eventId || local.pending.length === 0) return;
      if (syncingRef.current) return;
      syncingRef.current = true;
      // Snapshot exactly which items we're sending. On success we remove ONLY
      // these from the CURRENT queue (which may have grown mid-flight from an
      // offline scan) — never blindly reset to [], or a validation enqueued
      // while this POST was in flight would be silently dropped and never resent.
      const sentItems = local.pending;
      const sentIds = new Set(sentItems.map((p) => p.ticketId));
      try {
        const res = await customInstance<{
          data: {
            results: Array<{
              ticketId: string;
              ok: boolean;
              reason?: string;
              usedAt?: string;
            }>;
          };
        }>('/api/v1/producer/tickets/validate-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ eventId, items: sentItems }),
        });
        const conflicts = res.data.results.filter(
          (r) => !r.ok && r.reason === 'ALREADY_USED',
        ).length;
        if (conflicts > 0) setConflictCount((c) => c + conflicts);
        const current = stateRef.current ?? local;
        const remaining = current.pending.filter((p) => !sentIds.has(p.ticketId));
        const next = { ...current, pending: remaining };
        stateRef.current = next;
        void saveState(slug, next);
        setPendingCount(remaining.length);
        setIsOffline(false);
        void refetchEvent();
      } catch {
        // continua offline; próxima janela tenta de novo
      } finally {
        syncingRef.current = false;
      }
    }

    const onOnline = () => void syncPending();
    window.addEventListener('online', onOnline);
    const interval = setInterval(() => void syncPending(), 30_000);
    return () => {
      window.removeEventListener('online', onOnline);
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  return (
    <RoleGate allow={['PRODUCER', 'ADMIN']}>
      {() => (
        <div
          // `.dark` fica em cada faixa, não aqui: a recusa precisa do vermelho
          // forte do tema claro (ver FeedbackPanel).
          className="flex min-h-dvh flex-col"
          onClick={primeAudio}
        >
          <header className="dark flex items-center justify-between gap-3 bg-background px-2 py-1.5 text-foreground">
            <Link
              href={`/painel-produtor/eventos/${slug}`}
              className="flex min-h-11 min-w-0 items-center gap-1 rounded-lg px-2 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronLeft className="size-5 shrink-0" aria-hidden />
              <span className="sr-only">Sair da portaria de </span>
              <span className="truncate">{eventTitle ?? 'Voltar'}</span>
            </Link>
            <p className="shrink-0 px-2 text-right text-[15px] leading-tight tabular-nums">
              <strong className="text-lg">{validatedCount}</strong> de {totalTickets}
              <br />
              entraram
            </p>
          </header>
          <ConnectionStatus
            isOffline={isOffline}
            offlineReady={offlineReady}
            pendingCount={pendingCount}
            conflictCount={conflictCount}
          />

          <main className="flex flex-1 flex-col md:flex-row">
            <h1 className="sr-only">Portaria</h1>
            <Scanner onScan={handleScan} />
            <div role="status" className="flex flex-1">
              <FeedbackPanel feedback={feedback} sessionCount={sessionCount} />
            </div>
          </main>

          <footer className="dark bg-background px-4 text-foreground pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            {/* Sair desta tela sem rede perderia o leitor: não haveria como
                carregá-la de novo na porta do evento. */}
            {isOffline ? (
              <p className="flex min-h-14 items-center justify-center text-center text-[15px] text-muted-foreground">
                A busca por nome volta quando houver internet.
              </p>
            ) : (
              <Button asChild variant="outline" size="lg" full>
                <Link href={`/painel-produtor/eventos/${slug}?aba=compradores`}>
                  <Search aria-hidden />
                  Buscar por nome ou código
                </Link>
              </Button>
            )}
          </footer>
        </div>
      )}
    </RoleGate>
  );
}
