import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * El texto de la pantalla no puede quedar doblemente codificado.
 *
 * Un archivo esta en UTF-8, pero el TEXTO dentro puede quedar codificado
 * dos veces (UTF-8 -> latin-1 -> UTF-8): "codigo" con la "o" acentuada
 * partida en dos caracteres, o un guion largo que aparece como tres
 * caracteres raros. Se ve en la pantalla y es una falta de respeto por
 * quien lee.
 *
 * La deteccion mira los caracteres que ENCABEZAN una secuencia doble
 * codificada: son el byte cp1252 del primer byte UTF-8 del texto original
 * (C3, E2, F0, D0). Se arman con String.fromCharCode a proposito: escritos
 * como literales en este archivo, el harian ofensor de si mismo.
 *
 * Ojo: los bytes E2 80 NO sirven como detector: son legitimos en UTF-8
 * (el guion largo, la vineta, las comillas curvas) y detectarlos marca
 * archivos sanos.
 */
const ENCABEZADOS = [0xc3, 0xc2, 0xe2, 0xf0, 0xd0, 0xef].map((cp) => String.fromCharCode(cp))

// Lo que puede seguir a un encabezado roto: un caracter del rango 0x80-0xBF
// de cp1252 (los acentos partidos) o de los especiales de cp1252 (comillas,
// guiones, elipsis, vineta, trademark).
const CONTINUACION = '\\u0080-\\u00BF\\u2019\\u2013\\u2014\\u2026\\u20AC\\u201C\\u201D\\u2022\\u2122\\u201A\\u201E'

const PATRON = new RegExp(`[${ENCABEZADOS.join('')}][${CONTINUACION}]`)

const EXTENSIONES = ['.ts', '.tsx', '.js', '.jsx', '.css']

function archivosDe(carpeta: string): string[] {
  const salida: string[] = []

  for (const entrada of readdirSync(carpeta)) {
    const ruta = join(carpeta, entrada)

    if (statSync(ruta).isDirectory()) {
      salida.push(...archivosDe(ruta))
      continue
    }

    if (EXTENSIONES.some((extension) => entrada.endsWith(extension))) {
      salida.push(ruta)
    }
  }

  return salida
}

describe('texto de la pantalla', () => {
  it('no tiene texto doblemente codificado', () => {
    const raiz = join(__dirname, '..')
    const ofensores: string[] = []

    for (const archivo of archivosDe(raiz)) {
      // El archivo que detecta el problema no puede ser un ofensor.
      if (archivo.includes('textoCodificado.test')) continue

      if (PATRON.test(readFileSync(archivo, 'utf-8'))) {
        ofensores.push(relative(raiz, archivo))
      }
    }

    expect(
      ofensores,
      `Estos archivos tienen texto doblemente codificado (asi se ve en la pantalla):\n${ofensores.join('\n')}`,
    ).toEqual([])
  })
})
