import 'server-only'
import { db } from '@/lib/mock/store'

export const presencaDoDia = (perfilId: string, dia: string) => db().presencas.find((p) => p.perfilId === perfilId && p.dia === dia) ?? null

/** Presenças da empresa entre dois dias (inclusive, "AAAA-MM-DD"). */
export const presencasDaEmpresa = (empresaId: string, de: string, ate: string) =>
  db().presencas.filter((p) => p.empresaId === empresaId && p.dia >= de && p.dia <= ate)

/** Presenças da pessoa nos dias indicados. */
export const presencasDoPerfil = (perfilId: string, dias: string[]) =>
  db().presencas.filter((p) => p.perfilId === perfilId && dias.includes(p.dia))

/** Presenças da pessoa a partir de um dia (inclusive), mais recentes primeiro. */
export const presencasDoPerfilDesde = (perfilId: string, desde: string) =>
  db()
    .presencas.filter((p) => p.perfilId === perfilId && p.dia >= desde)
    .sort((a, b) => b.dia.localeCompare(a.dia))

/** Presenças de toda a empresa num dia. */
export const presencasDoDia = (empresaId: string, dia: string) => db().presencas.filter((p) => p.empresaId === empresaId && p.dia === dia)
