'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Check, X, AlertTriangle, WifiOff, Camera } from 'lucide-react';
import { RoleGate } from '@/components/role-gate';
import { useProducerControllerGetEvent } from '@/generated/api';
import { customInstance } from '@/lib/api';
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

function FeedbackPanel({ feedback }: { feedback: FeedbackKind }) {
  if (feedback.kind === 'success') {
    return (
      <div className="w-full rounded-[8px] border-2 border-green-400 bg-green-400/10 p-6 text-center">
        <div className="flex items-center justify-center gap-2 mb-2">
          <Check className="w-4 h-4 text-green-400" />
          <p className="font-mono text-xs text-green-400 uppercase tracking-widest">Bem-vindo</p>
        </div>
        <p className="text-4xl font-bold text-green-400">{feedback.holderFirstName}</p>
        <p className="text-sm text-muted-foreground mt-2">
          {ticketLabel(feedback.batchName, feedback.sectorName)} · {feedback.shortCode}
        </p>
        <div
          className="mt-3 mx-auto w-3 h-3 rounded-full"
          style={{ backgroundColor: feedback.sectorColor }}
        />
      </div>
    );
  }

  if (feedback.kind === 'already_used') {
    return (
      <div className="w-full rounded-[8px] border-2 border-red-500 bg-red-500/10 p-6 text-center">
        <div className="flex items-center justify-center gap-2 mb-2">
          <X className="w-4 h-4 text-red-400" />
          <p className="font-mono text-xs text-red-400 uppercase tracking-widest">Já usado</p>
        </div>
        {feedback.usedAt && (
          <p className="text-sm text-muted-foreground">às {fmtTime(feedback.usedAt)}</p>
        )}
      </div>
    );
  }

  if (feedback.kind === 'wrong_event') {
    return (
      <div className="w-full rounded-[8px] border-2 border-yellow-400 bg-yellow-400/10 p-6 text-center">
        <p className="font-mono text-xs text-yellow-400 uppercase tracking-widest">
          Outro evento
        </p>
      </div>
    );
  }

  if (feedback.kind === 'not_found') {
    return (
      <div className="w-full rounded-[8px] border-2 border-red-500 bg-red-500/10 p-6 text-center">
        <p className="font-mono text-xs text-red-400 uppercase tracking-widest">
          Não encontrado
        </p>
      </div>
    );
  }

  if (feedback.kind === 'invalid_status') {
    return (
      <div className="w-full rounded-[8px] border-2 border-yellow-400 bg-yellow-400/10 p-6 text-center">
        <p className="font-mono text-xs text-yellow-400 uppercase tracking-widest">
          Reembolsado / Transferido
        </p>
      </div>
    );
  }

  if (feedback.kind === 'network_error') {
    return (
      <div className="w-full rounded-[8px] border-2 border-orange-400 bg-orange-400/10 p-6 text-center">
        <p className="font-mono text-xs text-orange-400 uppercase tracking-widest animate-pulse">
          Sem conexão — tentando…
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 text-muted-foreground py-6">
      <div className="w-3 h-3 rounded-full bg-accent animate-pulse" />
      <p className="font-mono text-xs uppercase tracking-widest">Aguardando leitura</p>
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
    <div className="relative w-full bg-black overflow-hidden" style={{ aspectRatio: '1/1' }}>
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="absolute inset-0 w-full h-full object-cover"
      />

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 p-6 text-center gap-3">
          <AlertTriangle className="w-8 h-8 text-yellow-400" />
          <p className="text-sm text-yellow-200 max-w-xs">{cameraError}</p>
          <button
            type="button"
            onClick={() => {
              setCameraError(null);
              void start();
            }}
            className="tap-target justify-center font-mono text-[11px] uppercase tracking-widest px-4 py-2 border border-accent text-accent rounded-[4px]"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {!started && !cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-6 text-center gap-4">
          <Camera className="w-10 h-10 text-accent" />
          <p className="text-sm text-foreground max-w-xs">
            Toque para liberar o uso da câmera traseira.
          </p>
          <button
            type="button"
            onClick={() => void start()}
            disabled={starting}
            className="font-mono text-xs uppercase tracking-widest px-6 py-3 bg-accent text-background rounded-[4px] disabled:opacity-50"
          >
            {starting ? 'Abrindo…' : 'Iniciar câmera'}
          </button>
        </div>
      )}

      {started && !cameraError && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative w-56 h-56">
            <div className="absolute top-0 left-0 w-8 h-8 border-t-[3px] border-l-[3px] border-accent" />
            <div className="absolute top-0 right-0 w-8 h-8 border-t-[3px] border-r-[3px] border-accent" />
            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-[3px] border-l-[3px] border-accent" />
            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-[3px] border-r-[3px] border-accent" />
          </div>
        </div>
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
          className="min-h-dvh bg-background flex flex-col"
          onClick={primeAudio}
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border/40">
            <Link
              href={`/painel-produtor/eventos/${slug}`}
              className="tap-target shrink-0 font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              ← voltar
            </Link>
            {/* Cluster de status: no celular quebra em linhas em vez de empurrar a barra */}
            <div className="flex items-center justify-end gap-3 max-sm:flex-wrap max-sm:gap-y-1 min-w-0">
              {isOffline && (
                <span className="flex items-center gap-1 font-mono text-xs text-orange-400 animate-pulse">
                  <WifiOff className="w-3 h-3" /> offline
                </span>
              )}
              {pendingCount > 0 && (
                <span className="font-mono text-xs text-yellow-400">
                  {pendingCount} offline p/ sincronizar
                </span>
              )}
              {conflictCount > 0 && (
                <span className="font-mono text-xs text-red-400">
                  {conflictCount} conflito{conflictCount > 1 ? 's' : ''} (validado 2x)
                </span>
              )}
              {offlineReady && (
                // Precisa aparecer JUSTAMENTE no celular: é a única confirmação
                // que o operador tem, na porta do evento, de que o cache está
                // armado antes de perder rede. O flex-wrap do pai acomoda.
                <span className="font-mono text-[10px] text-muted-foreground uppercase">
                  <span className="sm:hidden">offline ok</span>
                  <span className="hidden sm:inline">modo offline pronto</span>
                </span>
              )}
              <span className="font-mono text-sm text-accent font-medium">
                {validatedCount} / {totalTickets} validados
              </span>
            </div>
          </div>

          <Scanner onScan={handleScan} />

          <div className="flex-1 flex flex-col p-4 w-full max-w-sm mx-auto">
            <FeedbackPanel feedback={feedback} />
            <p className="font-mono text-xs text-muted-foreground/50 text-center mt-auto pt-6 uppercase tracking-widest">
              Portaria · {slug}
            </p>
          </div>
        </div>
      )}
    </RoleGate>
  );
}
