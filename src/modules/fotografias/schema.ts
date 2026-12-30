import { z } from 'zod'

export interface Fotografia {
  id: string
  /** Empresa dona do registo (multi-empresa: cada empresa só vê os seus dados). */
  empresaId: string
  clientId: string
  obraId: string
  obraEtapaId: string | null
  elementoId: string | null
  notaId: string | null
  /** Caminho do ficheiro: `<obraId>/<id>.jpg` (ver lib/fotos-loja.ts). */
  caminho: string
  legenda: string | null
  /** Fase 2: só fotografias aprovadas aparecem no portal do cliente. */
  aprovadaCliente: boolean
  autorId: string
  criadoEm: string
  arquivadoEm: string | null
}

/** Limite depois da compressão no dispositivo (ver lib/imagem.ts). */
export const FOTO_MAX_BYTES = 900_000

/** Miniatura das listas e dos cartões, feita no dispositivo ao mesmo tempo. */
export const MINIATURA_MAX_BYTES = 80_000

/** O dispositivo envia sempre JPEG (lib/imagem.ts); qualquer outro formato é recusado. */
const jpeg = (maxBytes: number) =>
  z
    .string()
    .startsWith('data:image/jpeg;base64,/9j/', 'Ficheiro inválido.')
    .max(Math.ceil((maxBytes * 4) / 3) + 100, 'Fotografia demasiado grande.')

export const novaFotografiaSchema = z.object({
  clientId: z.uuid(),
  obraId: z.string().min(1),
  obraEtapaId: z
    .string()
    .optional()
    .transform((v) => v || null),
  elementoId: z
    .string()
    .optional()
    .transform((v) => v || null),
  /** `clientId` da nota enviada no mesmo momento: a fotografia fica junto dessa nota. */
  notaClientId: z
    .union([z.uuid(), z.literal('')])
    .optional()
    .transform((v) => v || null),
  legenda: z.string().trim().max(200).optional(),
  dataUrl: jpeg(FOTO_MAX_BYTES),
  miniatura: jpeg(MINIATURA_MAX_BYTES),
})
