export interface ObraParaAnotar {
  id: string
  codigo: string
  titulo: string
  /** Etapa em que a obra está: a anotação fica ligada a ela sem a pessoa ter de a escolher. */
  obraEtapaId: string | null
}
