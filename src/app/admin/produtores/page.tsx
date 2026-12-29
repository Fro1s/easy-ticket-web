'use client';

import { FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { ProducerHeader } from '@/components/producer-header';
import { RoleGate } from '@/components/role-gate';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  useAdminControllerListProducers,
  useAdminControllerCreateProducer,
  useAdminControllerCreateProducerUser,
} from '@/generated/api';

type ProducerUser = { id: string; name?: string | null; email: string };

export default function AdminProdutoresPage() {
  const list = useAdminControllerListProducers();
  const producers = list.data?.data.items ?? [];

  const createProducer = useAdminControllerCreateProducer();
  const createUser = useAdminControllerCreateProducerUser();

  const [orgName, setOrgName] = useState('');
  const [orgCnpj, setOrgCnpj] = useState('');

  const [orgOpen, setOrgOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);

  const [userOrg, setUserOrg] = useState('');
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('');

  function submitOrg() {
    if (orgName.trim().length < 1) return;
    createProducer.mutate(
      { data: { name: orgName.trim(), cnpj: orgCnpj.trim() || undefined } },
      {
        onSuccess: () => {
          toast.success('Produtor cadastrado');
          setOrgOpen(false);
          setOrgName('');
          setOrgCnpj('');
          list.refetch();
        },
        onError: () => toast.error('Não foi possível cadastrar o produtor. Tente de novo.'),
      },
    );
  }

  function submitUser() {
    if (!userOrg || userName.trim().length < 1 || userPassword.length < 8) {
      toast.error('Escolha o produtor e preencha o nome e uma senha de pelo menos 8 caracteres.');
      return;
    }
    createUser.mutate(
      {
        producerId: userOrg,
        data: { name: userName.trim(), email: userEmail.trim(), password: userPassword },
      },
      {
        onSuccess: () => {
          toast.success('Acesso criado');
          setUserOpen(false);
          setUserName('');
          setUserEmail('');
          setUserPassword('');
          list.refetch();
        },
        onError: (e: unknown) => {
          const status = (e as { response?: { status?: number } })?.response?.status;
          toast.error(
            status === 409
              ? 'Este e-mail já tem uma conta. Use outro.'
              : 'Não foi possível criar o acesso. Tente de novo.',
          );
        },
      },
    );
  }

  function openUserDialog(producerId: string) {
    setUserOrg(producerId);
    setUserOpen(true);
  }

  return (
    <RoleGate allow={['ADMIN']}>
      {() => (
        <>
          <ProducerHeader scope="admin" />
          <main className="page-container pt-8 pb-16 sm:pt-10">
            <PageHeader
              title="Produtores"
              description="Quem vende pela Easy Ticket. Cadastre o produtor e depois crie o acesso de cada pessoa que vai usar o painel."
              actions={
                <Button variant="accent" onClick={() => setOrgOpen(true)}>
                  Cadastrar produtor
                </Button>
              }
            />

            {list.isLoading ? (
              <div aria-busy="true" aria-label="Carregando produtores" className="space-y-4">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : list.isError ? (
              <Alert variant="destructive">
                <AlertDescription>
                  Não foi possível carregar os produtores. Recarregue a página para tentar de novo.
                </AlertDescription>
              </Alert>
            ) : producers.length === 0 ? (
              <EmptyState
                title="Nenhum produtor cadastrado"
                description="Cadastre o primeiro para poder criar o acesso dele ao painel."
              />
            ) : (
              <>
                <Table className="max-md:hidden">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-0">Produtor</TableHead>
                      <TableHead className="text-right">Eventos</TableHead>
                      <TableHead>Quem tem acesso</TableHead>
                      <TableHead className="pr-0">
                        <span className="sr-only">Criar acesso</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {producers.map((p) => (
                      <TableRow key={p.id} className="*:align-top">
                        <TableCell className="pl-0 whitespace-normal">
                          <p className="text-[17px] font-semibold break-words">{p.name}</p>
                          {p.cnpj && (
                            <p className="text-[15px] text-muted-foreground">CNPJ {p.cnpj}</p>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{p.eventCount}</TableCell>
                        <TableCell className="whitespace-normal">
                          <UserList users={p.users} />
                        </TableCell>
                        <TableCell className="pr-0 text-right">
                          <Button variant="outline" size="sm" onClick={() => openUserDialog(p.id)}>
                            Criar acesso
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <ul className="border-t border-border md:hidden">
                  {producers.map((p) => (
                    <li key={p.id} className="space-y-4 border-b border-border py-5">
                      <div>
                        <h2 className="text-lg font-bold break-words">{p.name}</h2>
                        {p.cnpj && (
                          <p className="text-[15px] text-muted-foreground">CNPJ {p.cnpj}</p>
                        )}
                        <p className="text-[15px] text-muted-foreground">
                          {p.eventCount === 1 ? '1 evento' : `${p.eventCount} eventos`}
                        </p>
                      </div>
                      <div>
                        <p className="mb-1 text-[15px] font-semibold">Quem tem acesso</p>
                        <UserList users={p.users} />
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => openUserDialog(p.id)}
                      >
                        Criar acesso
                      </Button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </main>

          <Dialog open={orgOpen} onOpenChange={setOrgOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Cadastrar produtor</DialogTitle>
                <DialogDescription>
                  A empresa ou o grupo que organiza os eventos.
                </DialogDescription>
              </DialogHeader>
              <form
                className="space-y-5"
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  submitOrg();
                }}
              >
                <Field label="Nome" htmlFor="org-name">
                  <Input
                    id="org-name"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    autoComplete="off"
                    required
                  />
                </Field>
                <Field label="CNPJ (opcional)" htmlFor="org-cnpj">
                  <Input
                    id="org-cnpj"
                    value={orgCnpj}
                    onChange={(e) => setOrgCnpj(e.target.value)}
                    placeholder="00.000.000/0001-00"
                    autoComplete="off"
                  />
                </Field>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOrgOpen(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit" variant="accent" disabled={createProducer.isPending}>
                    {createProducer.isPending ? 'Cadastrando…' : 'Cadastrar produtor'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          <Dialog open={userOpen} onOpenChange={setUserOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Criar acesso ao painel</DialogTitle>
                <DialogDescription>
                  A pessoa entra com este e-mail e esta senha e vê todos os eventos do produtor.
                </DialogDescription>
              </DialogHeader>
              <form
                className="space-y-5"
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  submitUser();
                }}
              >
                <Field label="Produtor" htmlFor="user-org">
                  <Select
                    value={userOrg}
                    onValueChange={(v) => v && setUserOrg(v)}
                    items={producers.map((p) => ({ value: p.id, label: p.name }))}
                  >
                    <SelectTrigger id="user-org" className="sm:data-[size=default]:h-11">
                      <SelectValue placeholder="Escolha o produtor" />
                    </SelectTrigger>
                    <SelectContent>
                      {producers.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Nome" htmlFor="user-name">
                  <Input
                    id="user-name"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    autoComplete="off"
                    required
                  />
                </Field>
                <Field label="E-mail" htmlFor="user-email">
                  <Input
                    id="user-email"
                    type="email"
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    autoComplete="off"
                    required
                  />
                </Field>
                <Field
                  label="Senha inicial"
                  htmlFor="user-password"
                  hint="Pelo menos 8 caracteres. Anote para enviar à pessoa: ela não aparece de novo."
                >
                  <Input
                    id="user-password"
                    type="text"
                    value={userPassword}
                    onChange={(e) => setUserPassword(e.target.value)}
                    autoComplete="off"
                    minLength={8}
                    required
                  />
                </Field>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setUserOpen(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit" variant="accent" disabled={createUser.isPending}>
                    {createUser.isPending ? 'Criando…' : 'Criar acesso'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </>
      )}
    </RoleGate>
  );
}

function UserList({ users }: { users: ProducerUser[] }) {
  if (users.length === 0) {
    return <p className="text-[15px] text-muted-foreground">Ninguém ainda.</p>;
  }
  return (
    <ul className="space-y-2">
      {/* e-mail é token único: break-all evita rolagem de lado no celular */}
      {users.map((u) => (
        <li key={u.id} className="min-w-0 text-[15px]">
          {u.name && <span className="block break-words">{u.name}</span>}
          <span className="block break-all text-muted-foreground">{u.email}</span>
        </li>
      ))}
    </ul>
  );
}
