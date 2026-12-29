'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { AXIOS_INSTANCE } from '@/lib/api'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  type RecipientPayload,
  formatCpfInput,
  formatCpfDisplay,
  validateRecipient,
  parseRecipient,
  mapApiError,
} from '@/lib/transfer'

interface TransferTicketDialogProps {
  ticketId: string
  shortCode: string
  sectorName: string
  /** Botão que abre a janela. */
  children: React.ReactElement
}

type Step = 'idle' | 'confirming'

interface TransferResponse {
  id: string
  shortCode: string
  status: string
  recipientEmail: string
}

async function callTransferApi(
  ticketId: string,
  payload: RecipientPayload,
): Promise<TransferResponse> {
  const { data } = await AXIOS_INSTANCE.post<TransferResponse>(
    `/api/v1/tickets/${encodeURIComponent(ticketId)}/transfer`,
    payload,
  )
  return data
}

export function TransferTicketDialog({
  ticketId,
  shortCode,
  sectorName,
  children,
}: TransferTicketDialogProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [open, setOpen] = React.useState(false)
  const [step, setStep] = React.useState<Step>('idle')
  const [recipient, setRecipient] = React.useState('')
  const [fieldError, setFieldError] = React.useState<string | null>(null)
  const [apiError, setApiError] = React.useState<string | null>(null)

  // Foco automático só no desktop: no celular o dialog é um bottom-sheet e o
  // teclado subiria junto com ele, tampando o rodapé de ações. Lido via
  // useSyncExternalStore (e não setState num efeito, que gera render em
  // cascata); no servidor o snapshot é `false`, então não há divergência de
  // hidratação e o desktop segue com o foco de hoje.
  const autoFocusRecipient = React.useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia('(min-width: 640px)')
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia('(min-width: 640px)').matches,
    () => false,
  )

  const mutation = useMutation({
    mutationFn: () => {
      const payload = parseRecipient(recipient)
      if (!payload) throw new Error('Invalid recipient')
      return callTransferApi(ticketId, payload)
    },
    onSuccess: () => {
      setOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/me/tickets'] })
      toast.success('Ingresso transferido')
      router.push('/meus-ingressos')
    },
    onError: (error) => {
      setApiError(mapApiError(error))
    },
  })

  function reset() {
    setStep('idle')
    setRecipient('')
    setFieldError(null)
    setApiError(null)
    mutation.reset()
  }

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (!next) reset()
  }

  function handleRecipientChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value
    setFieldError(null)
    // Letters or '@' → email mode (no transformation). Otherwise → CPF mask.
    if (raw.includes('@') || /[a-zA-Z]/.test(raw)) {
      setRecipient(raw)
    } else {
      setRecipient(formatCpfInput(raw))
    }
  }

  function handleContinue() {
    const error = validateRecipient(recipient)
    if (error) {
      setFieldError(error)
      return
    }
    setStep('confirming')
  }

  const parsed = step === 'confirming' ? parseRecipient(recipient) : null
  const recipientDisplay = parsed
    ? 'email' in parsed
      ? parsed.email
      : formatCpfDisplay(parsed.cpf)
    : ''

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={children} />

      {/* O `bottom` negativo do rodapé compensa o padding do dialog: com 0, ele
          sobe e cobre a última linha do conteúdo (a mensagem de erro). */}
      <DialogContent>
        {step === 'idle' && (
          <>
            <DialogHeader>
              <DialogTitle>Transferir ingresso</DialogTitle>
              <DialogDescription>
                {sectorName}, código {shortCode}
              </DialogDescription>
            </DialogHeader>

            <Field
              label="E-mail ou CPF de quem vai receber"
              htmlFor="transfer-recipient"
              hint="A pessoa precisa ter conta no Easy Ticket."
              error={fieldError ?? undefined}
            >
              <Input
                id="transfer-recipient"
                value={recipient}
                onChange={handleRecipientChange}
                placeholder="nome@email.com ou 000.000.000-00"
                aria-invalid={fieldError ? true : undefined}
                autoComplete="off"
                autoFocus={autoFocusRecipient}
              />
            </Field>

            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>
                Cancelar
              </DialogClose>
              <Button variant="accent" onClick={handleContinue}>
                Continuar
              </Button>
            </DialogFooter>
          </>
        )}

        {step === 'confirming' && (
          <>
            <DialogHeader>
              <DialogTitle>Confirmar transferência</DialogTitle>
              <DialogDescription>
                {sectorName}, código {shortCode}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4">
              <div>
                <p className="text-[15px] text-muted-foreground">Quem vai receber</p>
                <p className="text-lg font-bold break-all tabular-nums">{recipientDisplay}</p>
              </div>
              <p className="text-base">
                O ingresso sai da sua conta e não dá para desfazer. Confira se o
                destinatário está certo.
              </p>
              {apiError && (
                <Alert variant="destructive">
                  <AlertDescription>{apiError}</AlertDescription>
                </Alert>
              )}
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setStep('idle')
                  setApiError(null)
                }}
                disabled={mutation.isPending}
              >
                Voltar
              </Button>
              <Button
                variant="accent"
                onClick={() => mutation.mutate()}
                disabled={mutation.isPending}
              >
                {mutation.isPending ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden />
                    Transferindo…
                  </>
                ) : (
                  'Transferir ingresso'
                )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default TransferTicketDialog
