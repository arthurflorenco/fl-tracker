'use client'
/**
 * Por pessoa (administração): estado do convite, copiar o link, convidar e editar nome/email/papel.
 * O link de convite é de uso único e expira em 7 dias (ver modules/utilizadores/actions.ts).
 */
import { useState, useSyncExternalStore } from 'react'
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm'
import { Field, Input, Select } from '@/components/ui/Field'
import { useI18n } from '@/i18n/client'
import { cn } from '@/lib/utils'
import { alterarPessoa, convidarPessoa, reporAutenticador } from '@/modules/utilizadores/actions'
import { PAPEIS_FASE1, type Papel } from '@/modules/utilizadores/schema'

export interface PessoaGerivel {
  id: string
  nome: string
  email: string
  papel: Papel
  ativo: boolean
  conviteToken: string | null
  conviteExpiraEm: string | null
  conviteAceiteEm: string | null
  /** Já tem conta no Supabase Auth (com autenticador): pode repor-se o autenticador. */
  temConta?: boolean
}

const semEmail = (email: string) => email.endsWith('.invalid')

export function GerirPessoa({ pessoa }: { pessoa: PessoaGerivel }) {
  const { t, f } = useI18n()
  const tu = t.utilizadores
  const [aberto, setAberto] = useState<'convidar' | 'editar' | null>(null)
  const [copiado, setCopiado] = useState(false)
  const expirado = pessoa.conviteExpiraEm != null && pessoa.conviteExpiraEm < new Date().toISOString()
  const pendente = pessoa.conviteToken && !expirado
  // A origem só existe no browser; no servidor fica vazia (sem diferenças na hidratação).
  const origem = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => '',
  )
  const link = pendente && origem ? `${origem}/convite/${pessoa.conviteToken}` : null

  const estado = pessoa.conviteAceiteEm
    ? tu.conviteAceite
    : pendente
      ? tu.convidado(f.data(pessoa.conviteExpiraEm))
      : expirado
        ? tu.conviteExpirado
        : tu.semConvite

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3 text-[13px] max-md:gap-x-5 max-md:py-1 max-md:text-[14px] font-medium">
        <span className={cn(pessoa.conviteAceiteEm ? 'text-ok' : pendente ? 'text-accent' : 'text-text-dim')}>{estado}</span>
        {pessoa.ativo && (
          <button
            type="button"
            onClick={() => setAberto(aberto === 'convidar' ? null : 'convidar')}
            className="toque text-text-mid hover:text-accent"
          >
            {pendente || pessoa.conviteAceiteEm ? tu.novoConvite : tu.convidar}
          </button>
        )}
        <button
          type="button"
          onClick={() => setAberto(aberto === 'editar' ? null : 'editar')}
          className="toque text-text-mid hover:text-accent"
        >
          {tu.editar}
        </button>
        {pessoa.temConta && (
          <ActionForm action={reporAutenticador} resetOnSuccess={false} className="contents">
            <input type="hidden" name="perfilId" value={pessoa.id} />
            <button type="submit" className="toque text-text-mid hover:text-accent" title={tu.reporAutenticadorAjuda}>
              {tu.reporAutenticador}
            </button>
          </ActionForm>
        )}
      </div>

      {link && (
        <div className="flex flex-wrap items-center gap-2">
          <Input
            readOnly
            value={link}
            className="min-w-0 flex-1 py-2 text-[12px]"
            aria-label={tu.linkConvite}
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(link)
              setCopiado(true)
              setTimeout(() => setCopiado(false), 2000)
            }}
            className="rounded-full bg-dark3 px-3.5 py-2 text-[13px] font-medium hover:text-accent"
          >
            {copiado ? tu.copiado : tu.copiar}
          </button>
        </div>
      )}

      {aberto === 'convidar' && (
        <ActionForm
          action={convidarPessoa}
          resetOnSuccess={false}
          onSuccess={() => setAberto(null)}
          className="flex flex-wrap items-end gap-3"
        >
          <input type="hidden" name="perfilId" value={pessoa.id} />
          <Field label={tu.email} name="email" className="min-w-[220px] flex-1">
            <Input name="email" type="email" required defaultValue={semEmail(pessoa.email) ? '' : pessoa.email} />
          </Field>
          <SubmitButton size="sm">{tu.gerarLink}</SubmitButton>
        </ActionForm>
      )}

      {aberto === 'editar' && (
        <ActionForm
          action={alterarPessoa}
          resetOnSuccess={false}
          onSuccess={() => setAberto(null)}
          className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end"
        >
          <input type="hidden" name="perfilId" value={pessoa.id} />
          <Field label={tu.nome} name="nome">
            <Input name="nome" required defaultValue={pessoa.nome} />
          </Field>
          <Field label={tu.email} name="email">
            <Input name="email" type="email" required defaultValue={pessoa.email} />
          </Field>
          <Field label={tu.papel} name="papel">
            <Select name="papel" defaultValue={pessoa.papel}>
              {PAPEIS_FASE1.map((p) => (
                <option key={p} value={p}>
                  {t.rotulos.papel[p]}
                </option>
              ))}
            </Select>
          </Field>
          <SubmitButton size="sm" className="sm:col-span-3 sm:justify-self-start">
            {t.comum.guardar}
          </SubmitButton>
        </ActionForm>
      )}
    </div>
  )
}
