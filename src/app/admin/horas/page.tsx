import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getI18n, tituloDaPagina } from '@/i18n/server'
import { LOCALE } from '@/i18n/config'
import { Badge } from '@/components/ui/Badge'
import { Exportar } from '@/components/ui/Exportar'
import { Card } from '@/components/ui/Card'
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader'
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm'
import { UseiHoras } from '@/components/horas/UseiHoras'
import { chaveDia } from '@/lib/format'
import { exigirModulo } from '@/lib/modulos'
import { eAdmin, mesmaEmpresa } from '@/lib/permissions'
import { exigirArea } from '@/lib/session'
import { cn } from '@/lib/utils'
import { somarMes } from '@/modules/horas/calculos'
import { podeAlterarMovimento } from '@/modules/horas/schema'
import { anularHorasUsadas, reporHorasUsadas } from '@/modules/horas/actions'
import { bancoDaEquipa, bancoDaPessoa } from '@/modules/horas/queries'
import { perfilPorId } from '@/modules/utilizadores/queries'

export const generateMetadata = tituloDaPagina('bancoHoras')

export default async function HorasPage(props: PageProps<'/admin/horas'>) {
  const eu = await exigirArea('horas')
  exigirModulo(eu, 'presencas')
  const { t, f, idioma } = await getI18n()
  const th = t.horas
  const admin = eAdmin(eu)
  const sp = await props.searchParams
  const hoje = chaveDia(new Date())
  const mesHoje = hoje.slice(0, 7)
  const mes = typeof sp.mes === 'string' && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : mesHoje
  const vista = admin && sp.vista === 'equipa' ? 'equipa' : 'pessoa'
  const outro = admin && typeof sp.pessoa === 'string' ? perfilPorId(sp.pessoa) : null
  const pessoa = outro && mesmaEmpresa(eu, outro) ? outro : eu

  const loc = LOCALE[idioma]
  const mesTexto = new Intl.DateTimeFormat(loc, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${mes}-15T12:00:00Z`))
  const nomeMes = mesTexto.charAt(0).toUpperCase() + mesTexto.slice(1)
  const sinal = (m: number) => (m > 0 ? `+${f.duracao(m)}` : m < 0 ? `−${f.duracao(-m)}` : f.duracao(0))
  const url = (q: Record<string, string | undefined>) => {
    const p = new URLSearchParams()
    const base = { vista: vista === 'equipa' ? 'equipa' : undefined, pessoa: pessoa.id !== eu.id ? pessoa.id : undefined, mes, ...q }
    for (const [k, v] of Object.entries(base)) if (v) p.set(k, v)
    const s = p.toString()
    return `/admin/horas${s ? `?${s}` : ''}`
  }

  const separadores = admin && (
    <nav className="mb-6 flex gap-2" aria-label={th.titulo}>
      {[
        { id: 'pessoa', label: th.minhas, href: `/admin/horas?mes=${mes}` },
        { id: 'equipa', label: th.equipa, href: `/admin/horas?vista=equipa&mes=${mes}` },
      ].map((s) => (
        <Link
          key={s.id}
          href={s.href}
          aria-current={vista === s.id && (s.id === 'equipa' || pessoa.id === eu.id) ? 'page' : undefined}
          className={cn(
            'rounded-full px-4 py-3 text-[14px] font-medium md:py-2',
            vista === s.id && (s.id === 'equipa' || pessoa.id === eu.id)
              ? 'bg-ink text-on-ink'
              : 'text-text-mid shadow-[inset_0_0_0_1px_var(--line)] hover:text-accent',
          )}
        >
          {s.label}
        </Link>
      ))}
    </nav>
  )

  const seletorMes = (
    <div className="mb-6 flex items-center gap-3">
      <Link
        href={url({ mes: somarMes(mes, -1) })}
        aria-label={th.mesAnterior}
        className="grid size-12 place-items-center rounded-full bg-dark2 shadow-suave hover:text-accent"
      >
        <ChevronLeft size={18} />
      </Link>
      <span className="min-w-[10ch] text-center text-[17px] font-medium">{nomeMes}</span>
      {mes < mesHoje ? (
        <Link
          href={url({ mes: somarMes(mes, 1) })}
          aria-label={th.mesSeguinte}
          className="grid size-12 place-items-center rounded-full bg-dark2 shadow-suave hover:text-accent"
        >
          <ChevronRight size={18} />
        </Link>
      ) : (
        <span className="size-12" />
      )}
    </div>
  )

  if (vista === 'equipa') {
    const linhas = bancoDaEquipa(eu.empresaId, mes, hoje)
    return (
      <>
        <PageHeader
          eyebrow={t.nav.bancoHoras}
          titulo={th.titulo}
          ajuda={th.descricao}
          acoes={<Exportar href={`/admin/horas/exportar?mes=${mes}`} label={th.exportar} />}
        />
        {separadores}
        {seletorMes}
        <Card className="overflow-x-auto p-0">
          <table className="tabela w-full sm:min-w-[640px] text-[14px]">
            <thead>
              <tr className="text-left text-[13px] font-medium text-text-dim">
                <th className="px-4 py-3 font-medium">{th.pessoa}</th>
                <th className="px-4 py-3 text-right font-medium">{th.trabalhadas}</th>
                <th className="px-4 py-3 text-right font-medium">{th.extra}</th>
                <th className="px-4 py-3 text-right font-medium">{th.emFalta}</th>
                <th className="px-4 py-3 text-right font-medium">{th.usadas}</th>
                <th className="px-4 py-3 text-right font-medium">{th.saldo}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {linhas.map((l) => (
                <tr key={l.perfil.id} className="hover:bg-dark3/40">
                  <td data-titulo className="px-4 py-3">
                    <Link
                      href={`/admin/horas?pessoa=${l.perfil.id}&mes=${mes}`}
                      className="font-medium hover:text-accent"
                      title={th.verPessoa(l.perfil.nome)}
                    >
                      {l.perfil.nome}
                    </Link>
                    <span className="block text-[12px] text-text-dim">{th.diasComPresenca(l.diasComPresenca)}</span>
                  </td>
                  <td data-l={th.trabalhadas} className="px-4 py-3 text-right tabular-nums">
                    {f.duracao(l.trabalhados)}
                  </td>
                  <td data-l={th.extra} className="px-4 py-3 text-right tabular-nums text-ok">
                    {l.extra ? `+${f.duracao(l.extra)}` : '—'}
                  </td>
                  <td data-l={th.emFalta} className="px-4 py-3 text-right tabular-nums text-danger">
                    {l.emFalta ? `−${f.duracao(l.emFalta)}` : '—'}
                  </td>
                  <td data-l={th.usadas} className="px-4 py-3 text-right tabular-nums">
                    {l.usadas ? f.duracao(l.usadas) : '—'}
                  </td>
                  <td data-l={th.saldo} className="px-4 py-3 text-right">
                    <Badge tom={l.saldo > 0 ? 'ok' : l.saldo < 0 ? 'perigo' : 'apagado'}>{sinal(l.saldo)}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </>
    )
  }

  const b = bancoDaPessoa(pessoa.id, eu.empresaId, mes, hoje)
  const desde = f.data(`${b.horario.inicioBanco}T12:00:00Z`)
  const eOutro = pessoa.id !== eu.id
  return (
    <>
      <PageHeader
        eyebrow={t.nav.bancoHoras}
        titulo={eOutro ? th.horasDe(pessoa.nome) : th.titulo}
        descricao={th.descricao}
        acoes={<UseiHoras perfilId={pessoa.id} hoje={hoje} admin={admin} rotulo={th.useiHoras} />}
      />
      {separadores}
      {eOutro && (
        <Link
          href={`/admin/horas?vista=equipa&mes=${mes}`}
          className="toque mb-4 inline-flex items-center gap-1 text-[13px] text-text-mid hover:text-accent"
        >
          <ChevronLeft size={16} /> {th.voltarEquipa}
        </Link>
      )}
      {seletorMes}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="flex flex-col gap-4">
          <Card className={cn('flex flex-col gap-1', b.saldo < 0 && 'shadow-[inset_0_0_0_1.5px_var(--danger)]')}>
            <p className="text-[13px] font-medium text-text-dim">{th.saldo}</p>
            <p
              className={cn(
                'numero text-[44px] md:text-[56px] leading-none tabular-nums',
                b.saldo > 0 ? 'text-ok' : b.saldo < 0 ? 'text-danger' : '',
              )}
            >
              {sinal(b.saldo)}
            </p>
            <p className="text-[14px] font-medium">{b.saldo > 0 ? th.aHaver : b.saldo < 0 ? th.emDivida : th.emDia}</p>
            <p className="text-[12px] text-text-dim">{th.saldoDetalhe(desde)}</p>
          </Card>
          <div className="grid grid-cols-2 gap-3">
            {[
              { l: th.trabalhadas, v: f.duracao(b.mes.trabalhados), c: '' },
              { l: th.extra, v: b.mes.extra ? `+${f.duracao(b.mes.extra)}` : f.duracao(0), c: b.mes.extra ? 'text-ok' : '' },
              { l: th.emFalta, v: b.mes.emFalta ? `−${f.duracao(b.mes.emFalta)}` : f.duracao(0), c: b.mes.emFalta ? 'text-danger' : '' },
              { l: th.usadas, v: f.duracao(b.mes.usadas), c: '' },
            ].map((k) => (
              <div key={k.l} className="rounded-[var(--radius-card)] bg-dark2 p-4 shadow-suave">
                <p className="text-[13px] font-medium text-text-dim">{k.l}</p>
                <p className={cn('mt-1 text-[20px] font-normal md:text-[24px] tabular-nums', k.c)}>{k.v}</p>
              </div>
            ))}
          </div>

          <Card>
            <SectionTitle>{th.movimentos}</SectionTitle>
            {b.movimentos.length === 0 ? (
              <p className="text-[14px] text-text-dim">{th.semMovimentos}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {b.movimentos.map((m) => {
                  const podeMexer = podeAlterarMovimento(eu, m)
                  return (
                    <li key={m.id} className="flex items-center justify-between gap-3 py-3">
                      <div className={cn('min-w-0', m.anuladoEm && 'text-text-dim line-through')}>
                        <p className="text-[15px] font-medium tabular-nums">
                          {f.duracao(m.minutos)} · {th.tipos[m.tipo]}
                        </p>
                        <p className="truncate text-[12px] text-text-dim">
                          {f.diaSemana(`${m.dia}T12:00:00Z`)}
                          {m.nota ? ` · ${m.nota}` : ''}
                        </p>
                      </div>
                      {m.anuladoEm && <Badge tom="apagado">{th.anulado}</Badge>}
                      {podeMexer && (
                        <ActionForm action={m.anuladoEm ? reporHorasUsadas : anularHorasUsadas}>
                          <input type="hidden" name="movimentoId" value={m.id} />
                          <SubmitButton size="sm" variant="secondary" className="rounded-full">
                            {m.anuladoEm ? th.repor : th.anular}
                          </SubmitButton>
                        </ActionForm>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>

        <Card>
          <SectionTitle>{th.dias}</SectionTitle>
          {b.mes.dias.length === 0 ? (
            <p className="text-[14px] text-text-dim">{th.semDias}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {[...b.mes.dias].reverse().map((d) => (
                <li key={d.dia} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium capitalize">
                      {f.diaSemana(`${d.dia}T12:00:00Z`)}
                      {d.tipo !== 'util' && (
                        <Badge tom="destaque" className="ml-2 align-middle">
                          {d.tipo === 'feriado' ? th.feriado : th.folga}
                        </Badge>
                      )}
                    </p>
                    <p className="text-[12px] tabular-nums text-text-dim">
                      {d.entrada ?? '—'}–{d.saida ?? '—'}
                      {d.entrada && d.saida && d.entrada < b.horario.almocoFim && d.saida > b.horario.almocoInicio ? ` · ${th.almoco}` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[15px] font-bold tabular-nums">{f.duracao(d.trabalhados)}</p>
                    <p
                      className={cn(
                        'text-[12px] font-medium tabular-nums',
                        d.diferenca > 0 ? 'text-ok' : d.diferenca < 0 ? 'text-danger' : 'text-text-dim',
                      )}
                    >
                      {d.diferenca === 0
                        ? '—'
                        : d.diferenca > 0
                          ? `+${f.duracao(d.diferenca)} ${th.extra.toLowerCase()}`
                          : `−${f.duracao(-d.diferenca)}`}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
