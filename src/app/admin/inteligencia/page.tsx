import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { PedirAnalise } from '@/components/inteligencia/PedirAnalise'
import { buttonClass } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { getI18n, tituloDaPagina } from '@/i18n/server'
import { MODO_DEMO } from '@/lib/demo'
import { exigirModulo } from '@/lib/modulos'
import { exigirArea } from '@/lib/session'
import { cn } from '@/lib/utils'
import { dadosEmpresa } from '@/modules/inteligencia/dados'
import { iaLigada } from '@/modules/inteligencia/ia'
import { analisesDe, ultimaAnalise } from '@/modules/inteligencia/queries'
import { avisos, DIAS_PARADA } from '@/modules/inteligencia/regras'
import { devePedirSozinha, HREF_DESTINO, vaga } from '@/modules/inteligencia/schema'

export const generateMetadata = tituloDaPagina('inteligencia')
// A ação corre nesta rota e espera pela IA.
export const maxDuration = 60

export default async function InteligenciaPage() {
  const eu = await exigirArea('inteligencia')
  exigirModulo(eu, 'inteligencia')
  const { t, f, idioma } = await getI18n()
  const ti = t.inteligencia
  const dados = dadosEmpresa(eu.empresaId)
  const analise = ultimaAnalise(eu.empresaId, idioma)
  const feitas = analisesDe(eu.empresaId)
  const sozinha = devePedirSozinha(feitas, idioma, MODO_DEMO)
  const podePedir = iaLigada() && dados.temHoras && !['limite', 'falhas'].includes(vaga(feitas, idioma, MODO_DEMO))
  const { obras, gerais } = avisos(dados)
  const h = (n: number) => f.horas(n)

  const linhas = [
    ...obras.map((a) => ({
      href: `/admin/obras/${a.obraId}${a.tipo === 'problemas' ? '?tab=notas' : ''}`,
      titulo: a.titulo,
      grave: a.tipo === 'prejuizo' || a.tipo === 'prazo',
      texto:
        a.tipo === 'prejuizo'
          ? ti.aviso.prejuizo(f.euro(a.valor))
          : a.tipo === 'etapaExcedida'
            ? ti.aviso.etapaExcedida(a.etapa, h(a.horas), h(a.previstas))
            : a.tipo === 'prazo'
              ? ti.aviso.prazo(a.dias)
              : a.tipo === 'parada'
                ? ti.aviso.parada(a.dias)
                : a.tipo === 'problemas'
                  ? ti.aviso.problemas(a.n)
                  : ti.aviso.semValor,
    })),
    ...gerais.map((a) => ({
      grave: false,
      ...(a.tipo === 'horasPorLancar'
        ? { href: HREF_DESTINO.horas, titulo: ti.aviso.horasPorLancarTitulo, texto: ti.aviso.horasPorLancar(f.duracao(a.minutos)) }
        : a.tipo === 'orcamentos'
          ? { href: HREF_DESTINO.orcamentos, titulo: ti.aviso.orcamentosTitulo, texto: ti.aviso.orcamentos(a.n, a.dias) }
          : a.tipo === 'paradas'
            ? { href: HREF_DESTINO.obras, titulo: ti.aviso.paradasTitulo, texto: ti.aviso.paradas(a.n, DIAS_PARADA) }
            : a.tipo === 'semValores'
              ? { href: HREF_DESTINO.obras, titulo: ti.aviso.semValoresTitulo, texto: ti.aviso.semValores(a.n) }
              : { href: HREF_DESTINO.pessoas, titulo: ti.aviso.semCustoTitulo, texto: ti.aviso.semCusto(a.n) }),
    })),
  ]

  return (
    <>
      <PageHeader titulo={t.titulos.inteligencia} ajuda={ti.sub} />

      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] xl:gap-6">
        <div className="flex flex-col gap-8">
          <Card className="flex flex-col gap-5">
            <h2 className="text-[20px]">{ti.resumo}</h2>
            {analise ? (
              <p lang={analise.idioma} className="max-w-[62ch] text-[18px] leading-[1.5] text-pretty md:text-[20px]">
                {analise.resumo}
              </p>
            ) : (
              <p className="max-w-[62ch] text-[16px] text-text-mid">
                {!iaLigada() ? ti.desligada : dados.temHoras ? ti.semResumo : ti.semHoras}
              </p>
            )}
            {podePedir && <PedirAnalise sozinha={sozinha} primeira={!analise} />}
            {analise && <p className="text-[14px] text-text-dim">{ti.feito(f.data(analise.criadoEm))}</p>}
          </Card>

          {analise && (
            <section aria-labelledby="dicas">
              <h2 id="dicas" className="text-[20px]">
                {ti.dicas}
              </h2>
              <p className="mb-4 mt-1 text-[14px] text-text-mid">{ti.dicasAjuda}</p>
              <Card className="divide-y divide-line p-0 md:p-0">
                {analise.dicas.map((d, i) => (
                  <article key={i} className="flex flex-col items-start gap-3 p-5 md:p-6">
                    <div lang={analise.idioma} className="flex max-w-[62ch] flex-col gap-1.5">
                      <h3 className="text-[18px] leading-tight">{d.titulo}</h3>
                      <p className="text-[15px] text-text-mid">{d.porque}</p>
                      <p className="text-[16px]">{d.acao}</p>
                    </div>
                    <Link href={d.href} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
                      {d.pagina ? ti.abrir[d.pagina] : ti.abrirObra}
                    </Link>
                  </article>
                ))}
              </Card>
            </section>
          )}
        </div>

        <div className="flex flex-col gap-8">
          <section aria-labelledby="tratar">
            <h2 id="tratar" className="text-[20px]">
              {ti.tratar}
            </h2>
            <p className="mb-4 mt-1 text-[14px] text-text-mid">{ti.tratarAjuda}</p>
            <Card className="overflow-hidden divide-y divide-line p-0 md:p-0">
              {linhas.length === 0 && <p className="p-5 text-[15px] text-text-mid">{ti.tudoBem}</p>}
              {linhas.map((l, i) => (
                <Link key={i} href={l.href} className="flex min-h-16 items-center gap-3 p-4 hover:bg-dark3 md:px-5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-medium">{l.titulo}</span>
                    <span className={cn('block text-[14px]', l.grave ? 'text-danger' : 'text-text-mid')}>{l.texto}</span>
                  </span>
                  <ChevronRight size={18} strokeWidth={1.75} className="shrink-0 text-text-dim" />
                </Link>
              ))}
            </Card>
          </section>

          <Card className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-[14px] text-text-mid">{ti.horasSemana}</p>
              <p className="numero mt-2 text-[28px] leading-none">{h(dados.semana.minutos / 60)}</p>
              <p className="mt-2 text-[13px] text-text-dim">{ti.horasAntes(h(dados.semana.anterior / 60))}</p>
            </div>
            <div>
              <p className="text-[14px] text-text-mid">{ti.obrasAtivas}</p>
              <p className="numero mt-2 text-[28px] leading-none">{dados.obras.length}</p>
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
