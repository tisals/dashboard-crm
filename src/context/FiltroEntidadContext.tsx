import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

/**
 * The entity the whole CRM is limited to.
 *
 * The super administrator works with every company: eight thousand of
 * them. When he wants to see ONE, he does not want to filter screen by
 * screen. The filter lives here, in the header, and the screens that can
 * be limited read it.
 *
 * It is remembered: the administrator who works on one company all week
 * does not want to choose it every morning.
 */
export interface FiltroEntidadValue {
  /** The entity chosen, or null when everything is in sight. */
  entidadId: number | null
  /** The name of the chosen entity, for the label of the button. */
  entidadNombre: string | null
  setEntidad: (id: number | null, nombre?: string | null) => void
  limpiar: () => void
}

const CLAVE = 'filtro_entidad'

const FiltroEntidadContext = createContext<FiltroEntidadValue | null>(null)

export function FiltroEntidadProvider({ children }: { children: ReactNode }) {
  const [entidadId, setEntidadId] = useState<number | null>(() => {
    const guardado = localStorage.getItem(CLAVE)

    if (!guardado) {
      return null
    }

    const id = Number(guardado)

    return Number.isFinite(id) && id > 0 ? id : null
  })

  const [entidadNombre, setEntidadNombre] = useState<string | null>(() =>
    localStorage.getItem(CLAVE + '_nombre'),
  )

  useEffect(() => {
    if (entidadId === null) {
      localStorage.removeItem(CLAVE)
      localStorage.removeItem(CLAVE + '_nombre')

      return
    }

    localStorage.setItem(CLAVE, String(entidadId))

    if (entidadNombre) {
      localStorage.setItem(CLAVE + '_nombre', entidadNombre)
    }
  }, [entidadId, entidadNombre])

  const valor = useMemo<FiltroEntidadValue>(
    () => ({
      entidadId,
      entidadNombre,
      setEntidad: (id, nombre) => {
        setEntidadId(id)
        setEntidadNombre(nombre ?? null)
      },
      limpiar: () => {
        setEntidadId(null)
        setEntidadNombre(null)
      },
    }),
    [entidadId, entidadNombre],
  )

  return <FiltroEntidadContext.Provider value={valor}>{children}</FiltroEntidadContext.Provider>
}

/**
 * The filter, from anywhere.
 *
 * It is optional: a screen that cannot be limited just gets null.
 */
export function useFiltroEntidad(): FiltroEntidadValue {
  return useContext(FiltroEntidadContext) ?? {
    entidadId: null,
    entidadNombre: null,
    setEntidad: () => undefined,
    limpiar: () => undefined,
  }
}
