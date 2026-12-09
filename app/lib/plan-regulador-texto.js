// app/lib/plan-regulador-texto.js
// Textos del bloque "Plan Regulador" que ve el cliente (tarjeta e informe PDF).
//
// FIX 9-dic-2026. En producción se veían textos internos:
//   - "Superficie predial mínima ~null m²" cuando la zona no trae predial mínimo.
//   - "La zona … proviene de una identificación heurística…": el modelo repetía el
//     campo interno `fuente: heuristica_codigo` que recibía en el prompt.
//   - "No informado en la normativa entregada" como VALOR de un parámetro.
//   - Un "0" suelto en la tarjeta: `altura_max_pisos: 0` (lo dibujaba React).
// Regla: lo que no se sabe NO se muestra. Nada de explicar al cliente de dónde
// salió el dato ni cómo se identificó la zona.

// Frases que solo dicen "no tengo el dato".
const RE_SIN_DATO = /\bno\s+(se\s+)?(informad[oa]s?|disponibles?|detallad[oa]s?|especificad[oa]s?|indicad[oa]s?|incluid[oa]s?|definid[oa]s?|determinad[oa]s?|registrad[oa]s?|aplica)\b|\bsin\s+(informaci[oó]n|datos?|antecedentes)\b|\bno\s+incluye\s+par[aá]metros\b/i
// Frases que hablan del origen interno del dato.
const RE_ORIGEN_INTERNO = /heur[ií]stic|normativa\s+(oficial\s+)?entregada|ordenanza\s+consultada|informaci[oó]n\s+entregada|datos?\s+entregados?|identificaci[oó]n\s+(autom[aá]tica|aproximada)/i
// Valores vacíos disfrazados de texto.
const RE_VACIO = /^\s*(n\s*\/?\s*a|null|undefined|none|ninguno|-+|—+|\?+)?\s*$/i

const mayusInicial = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)
const esRuido = (s) => RE_SIN_DATO.test(s) || RE_ORIGEN_INTERNO.test(s)
const esOrigenInterno = (s) => RE_ORIGEN_INTERNO.test(s)

// Parámetro corto (uso de suelo, constructibilidad, densidad…): se parte por
// ";" y se botan las partes que solo dicen "no informado". Si no queda nada,
// null (la tarjeta y el informe omiten los parámetros en null).
export function limpiarParametro(valor) {
  if (valor == null) return null
  if (typeof valor === 'number') return isFinite(valor) && valor > 0 ? valor : null
  const s = String(valor).trim()
  if (RE_VACIO.test(s)) return null
  const partes = s.split(/\s*;\s*/).map((p) => p.trim()).filter(Boolean).filter((p) => !esRuido(p))
  if (!partes.length) return null
  return mayusInicial(partes.join('; '))
}

// Texto libre (observaciones, impacto en el valor): se botan solo las ORACIONES
// que hablan del origen interno del dato. Acá no se filtra por "no informado":
// en prosa esa frase puede ser parte de una explicación legítima.
export function limpiarTextoLibre(valor) {
  if (valor == null) return null
  const s = String(valor).replace(/\s+/g, ' ').trim()
  if (RE_VACIO.test(s)) return null
  const oraciones = s.split(/(?<=\.)\s+/).filter((o) => !esOrigenInterno(o))
  const out = oraciones.join(' ').trim()
  return out || null
}

// Primera frase de las observaciones: el dato duro del predial mínimo.
// Sin predial mínimo no hay frase: antes salía "Superficie predial mínima ~null m²".
// (La zona ya va en el título de la tarjeta; no hace falta repetirla.)
export function obsBasePredial(prcZona) {
  if (!prcZona) return ''
  if (prcZona.no_subdivisible) return `Zona no subdivisible (${prcZona.nombre || prcZona.zona}) · fuente: Plan Regulador.`
  const pm = Number(prcZona.predial_min)
  if (!(isFinite(pm) && pm > 0)) return ''
  return `Superficie predial mínima ~${pm.toLocaleString('es-CL')} m² · fuente: Plan Regulador${prcZona.fuente === 'ordenanza' ? ' (Ordenanza)' : ''}.`
}

// Normativa que se le pasa al modelo: solo los parámetros que SÍ se conocen y
// sin el campo interno `fuente`, para que no tenga nada "interno" que repetir.
export function normativaParaPrompt(prcZona) {
  if (!prcZona) return {}
  const campos = {
    zona: prcZona.zona,
    nombre_zona: prcZona.nombre,
    uso_suelo: prcZona.uso,
    densidad: prcZona.densidad,
    superficie_predial_minima_m2: prcZona.predial_min,
    constructibilidad: prcZona.constructibilidad,
  }
  return Object.fromEntries(Object.entries(campos).filter(([, v]) => v != null && v !== ''))
}

const PARAMETROS = [
  'uso_suelo', 'coef_constructibilidad', 'coef_ocupacion_suelo', 'densidad_max', 'adosamiento',
  'altura_max_pisos', 'altura_max_m', 'antejardin_m', 'antejardín_m', 'superficie_predial_minima_m2',
]

// Limpia el bloque completo antes de devolverlo al cliente. No toca zona ni
// nombre_zona (vienen del plan regulador, no del modelo).
export function limpiarPlanRegulador(pr) {
  if (!pr || typeof pr !== 'object') return pr
  const out = { ...pr }
  for (const k of PARAMETROS) if (k in out) out[k] = limpiarParametro(out[k])
  for (const k of ['observaciones', 'impacto_valor']) if (k in out) out[k] = limpiarTextoLibre(out[k])
  return out
}
