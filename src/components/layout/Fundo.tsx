'use client'
import { usePathname } from 'next/navigation'

/** [x em vw, y em vh, escala, rotação] das quatro formas. Mudar de secção leva-as para outro sítio. */
type Pose = [number, number, number, number]
const POSES: Pose[][] = [
  [
    [62, -14, 1, 0],
    [-9, 58, 1, 0],
    [84, 58, 1, 0],
    [34, 76, 0.8, 0],
  ],
  [
    [-8, -14, 1.1, 90],
    [76, 4, 0.9, 0],
    [54, 74, 1.1, 40],
    [6, 66, 1, 180],
  ],
  [
    [74, 38, 1.2, 180],
    [24, -18, 0.9, 0],
    [-6, 70, 0.9, 80],
    [60, -8, 1, 90],
  ],
]
const SECCOES = ['', 'obras', 'registar', 'presenca', 'horas', 'dashboard', 'resumo-semanal', 'projetos', 'analise']

/**
 * Formas geométricas fixas atrás de tudo, em pêssego: é o que se vê desfocado através do vidro.
 * A segunda é a "Dobra" do logótipo. Só CSS (`.forma`), sem biblioteca de animação.
 */
export function Fundo() {
  const seccao = usePathname().split('/')[2] ?? ''
  const pose = POSES[Math.max(0, SECCOES.indexOf(seccao)) % POSES.length]
  const estilo = (i: number) => ({
    transform: `translate(${pose[i][0]}vw, ${pose[i][1]}vh) scale(${pose[i][2]}) rotate(${pose[i][3]}deg)`,
  })
  return (
    <div aria-hidden className="no-print pointer-events-none fixed inset-0 -z-10 overflow-clip">
      <div className="papel absolute inset-0" />
      <div
        className="forma rounded-full"
        style={{ ...estilo(0), background: 'repeating-radial-gradient(circle, var(--forma-1) 0 12.4%, var(--forma-2) 12.5% 24.9%)' }}
      />
      <svg viewBox="0 0 100 100" className="forma" style={{ ...estilo(1), fill: 'var(--forma-3)' }}>
        <path d="M0 4a4 4 0 0 1 4-4h92a4 4 0 0 1 4 4v22a4 4 0 0 1-1.8 3.3L5 91.5A3 3 0 0 1 0 89z" />
      </svg>
      <div className="forma rounded-full" style={{ ...estilo(2), background: 'var(--forma-3)' }} />
      <div className="forma rounded-t-full" style={{ ...estilo(3), background: 'var(--forma-1)' }} />
    </div>
  )
}
