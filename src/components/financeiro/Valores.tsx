import { ActionForm, SubmitButton } from '@/components/ui/ActionForm'
import { BotaoGaveta } from '@/components/ui/BotaoGaveta'
import { buttonClass } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field, Input } from '@/components/ui/Field'
import { getI18n } from '@/i18n/server'
import { guardarRegrasSalario, guardarValores } from '@/modules/financeiro/actions'
import { parametrosSalario, valoresParaPreencher } from '@/modules/financeiro/queries'
import type { Obra } from '@/modules/obras/schema'
import { CampoEuro } from './CampoEuro'

/** Obras à vista; as restantes ficam recolhidas (há empresas com centenas em curso). */
const OBRAS_VISIVEIS = 12

/** Uma só lista com os dois números que a app não consegue saber sozinha: salários e valores das obras. */
export async function Valores({ empresaId }: { empresaId: string }) {
  const { t, f } = await getI18n()
  const tv = t.valores
  const { pessoas, obras } = valoresParaPreencher(empresaId)
  const regras = parametrosSalario(empresaId)

  const linhaObra = (o: Obra) => (
    <Linha
      key={o.id}
      nome={`${o.codigo} · ${o.titulo}`}
      campo={`v_${o.id}`}
      rotulo={tv.valorDe(o.codigo)}
      valor={o.valorContratado}
      falta={o.valorContratado == null ? tv.falta : null}
    />
  )

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-[60ch] text-[16px] text-text-mid">{tv.texto}</p>
      <ActionForm action={guardarValores} resetOnSuccess={false} className="flex flex-col gap-5">
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
          <Card>
            <h2 className="text-[20px]">{tv.salarios}</h2>
            <p className="mt-1 text-[14px] text-text-mid">{tv.salariosSub}</p>
            <div className="mt-3 divide-y divide-line">
              {pessoas.map(({ perfil, custo }) => (
                <Linha
                  key={perfil.id}
                  nome={perfil.nome}
                  campo={`s_${perfil.id}`}
                  rotulo={tv.salarioDe(perfil.nome)}
                  valor={custo?.salario?.mensal ?? null}
                  detalhe={custo && (custo.salario ? tv.porHora : tv.manual)(f.euro(custo.valor, { cent: true }))}
                  falta={custo ? null : tv.falta}
                />
              ))}
            </div>
          </Card>
          <Card>
            <h2 className="text-[20px]">{tv.obras}</h2>
            <p className="mt-1 text-[14px] text-text-mid">{tv.obrasSub}</p>
            <div className="mt-3 divide-y divide-line">{obras.slice(0, OBRAS_VISIVEIS).map(linhaObra)}</div>
            {obras.length > OBRAS_VISIVEIS && (
              <details className="border-t border-line">
                <summary className="toque cursor-pointer py-3 text-[14px] font-medium text-accent">
                  {tv.mostrarObras(obras.length - OBRAS_VISIVEIS)}
                </summary>
                <div className="divide-y divide-line">{obras.slice(OBRAS_VISIVEIS).map(linhaObra)}</div>
              </details>
            )}
          </Card>
        </div>
        <SubmitButton className="self-start max-sm:w-full">{tv.guardar}</SubmitButton>
      </ActionForm>

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[16px] font-medium">{tv.regras}</h2>
          <p className="mt-1 text-[14px] text-text-mid">
            {tv.regrasTexto(
              f.numero(regras.meses),
              f.pct(regras.encargosPct, { exato: true }),
              f.euro(regras.alimentacaoDia, { cent: true }),
            )}
          </p>
        </div>
        <BotaoGaveta rotulo={tv.mudarRegras} titulo={tv.regras} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
          <ActionForm action={guardarRegrasSalario} resetOnSuccess={false} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(
              [
                ['meses', tv.meses],
                ['encargosPct', tv.encargos],
                ['alimentacaoDia', tv.alimentacao],
                ['outrosMes', tv.outros],
                ['diasAno', tv.dias],
                ['horasSemana', tv.semana],
              ] as const
            ).map(([k, label]) => (
              <Field key={k} label={label} name={k}>
                <Input name={k} inputMode="decimal" required defaultValue={regras[k]} />
              </Field>
            ))}
            <SubmitButton className="sm:col-span-2">{t.comum.guardar}</SubmitButton>
          </ActionForm>
        </BotaoGaveta>
      </Card>
    </div>
  )
}

function Linha({
  nome,
  campo,
  rotulo,
  valor,
  detalhe,
  falta,
}: {
  nome: string
  campo: string
  rotulo: string
  valor: number | null
  detalhe?: string | null
  falta: string | null
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="text-[15px] leading-snug [overflow-wrap:anywhere]">{nome}</p>
        {falta ? <p className="text-[13px] text-accent">{falta}</p> : detalhe && <p className="text-[13px] text-text-mid">{detalhe}</p>}
      </div>
      <CampoEuro campo={campo} rotulo={rotulo} valor={valor} />
    </div>
  )
}
