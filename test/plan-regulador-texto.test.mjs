// test/plan-regulador-texto.test.mjs — parte de `npm test`
// Textos del bloque "Plan Regulador": lo que no se sabe no se muestra, y nada
// de textos internos. Los casos son los que se vieron en producción el 9-dic-2026.
import { limpiarParametro, limpiarTextoLibre, obsBasePredial, normativaParaPrompt, limpiarPlanRegulador } from '../app/lib/plan-regulador-texto.js'
import { COD_COMUNA, normalizaComuna } from '../app/lib/comunas.js'

let fail = 0
const ok = (name, cond, extra) => {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + name + (cond ? '' : '\n         ' + JSON.stringify(extra)))
  if (!cond) fail++
}

console.log('\n1) PREDIAL MÍNIMO — nunca más "~null m²"')
{
  const sin = obsBasePredial({ zona: 'U-PVEV/E-Ae2', predial_min: null, fuente: 'heuristica_codigo' })
  ok('sin predial mínimo no hay frase (ni "null" ni "m²")', sin === '', { sin })
  ok('con predial mínimo (ordenanza) queda como antes', obsBasePredial({ zona: 'X', predial_min: 500, fuente: 'ordenanza' }) === 'Superficie predial mínima ~500 m² · fuente: Plan Regulador (Ordenanza).')
  ok('predial de 4 cifras con separador de miles', /~1\.000 m²/.test(obsBasePredial({ zona: 'X', predial_min: 1000, fuente: 'ordenanza' })))
  ok('zona no subdivisible queda como antes', obsBasePredial({ zona: 'R-6', nombre: 'Resguardo', no_subdivisible: true }) === 'Zona no subdivisible (Resguardo) · fuente: Plan Regulador.')
  ok('predial 0 se trata como desconocido', obsBasePredial({ zona: 'Z', predial_min: 0 }) === '')
}

console.log('\n2) PARÁMETROS — los textos reales de producción')
{
  ok('"No informado en la normativa entregada" -> null', limpiarParametro('No informado en la normativa entregada') === null)
  ok('"No informada en la normativa entregada" -> null', limpiarParametro('No informada en la normativa entregada') === null)
  ok('"No informado" -> null', limpiarParametro('No informado') === null)
  ok('"No informada" -> null', limpiarParametro('No informada') === null)
  const uso1 = limpiarParametro('Residencial (vivienda), según zonificación comunal de Vitacura; uso específico no detallado en la ordenanza consultada')
  ok('uso de suelo: conserva lo útil y bota la coletilla', uso1 === 'Residencial (vivienda), según zonificación comunal de Vitacura', { uso1 })
  const uso2 = limpiarParametro('No informado en la normativa oficial entregada; referencialmente uso residencial acorde a edificio de departamentos en Vitacura')
  ok('uso de suelo: bota el "no informado" inicial y capitaliza', uso2 === 'Referencialmente uso residencial acorde a edificio de departamentos en Vitacura', { uso2 })
  ok('un valor normal no se toca', limpiarParametro('Residencial exclusivo') === 'Residencial exclusivo')
  ok('constructibilidad numérica no se toca', limpiarParametro(0.8) === 0.8 && limpiarParametro('0.8') === '0.8')
  ok('densidad con cifra no se toca', limpiarParametro('60 hab/ha') === '60 hab/ha')
  ok('altura 0 pisos -> null (era el "0" suelto de la tarjeta)', limpiarParametro(0) === null)
  ok('vacíos disfrazados -> null', ['', '  ', 'N/A', 'n/a', 'null', '-', '—', 'undefined'].every((v) => limpiarParametro(v) === null))
}

console.log('\n3) TEXTO LIBRE — fuera lo que habla del origen interno del dato')
{
  const obs = limpiarTextoLibre('Zona U-PVEV/E-Ae2 · fuente: Plan Regulador. La zona U-PVEV/E-Ae2 proviene de una identificación heurística y no incluye parámetros normativos detallados (uso de suelo, densidad, constructibilidad, predial mínimo). Se trata de un departamento en edificio consolidado de 1994 sobre Luis Carrera, por lo que la normativa incide poco en su valor; se recomienda verificar la ficha normativa vigente con la DOM de Vitacura.')
  ok('desaparece la oración de la "identificación heurística"', !/heur/i.test(obs), { obs })
  ok('se conservan la primera y la última oración', /^Zona U-PVEV\/E-Ae2 · fuente: Plan Regulador\./.test(obs) && /DOM de Vitacura\.$/.test(obs), { obs })
  const sub = 'Superficie predial mínima ~500 m² · fuente: Plan Regulador (Ordenanza). El mínimo rige para nuevas subdivisiones: este predio ya está subdividido e inscrito, por lo que puede demolerse y construirse una vivienda nueva. No es apto para proyecto inmobiliario (subdivisión o más de una vivienda).'
  ok('el texto fijo de predio bajo el mínimo queda intacto', limpiarTextoLibre(sub) === sub, { out: limpiarTextoLibre(sub) })
  ok('los decimales no cortan oraciones', limpiarTextoLibre('Constructibilidad de 0.8 permite ampliar. Buen potencial.') === 'Constructibilidad de 0.8 permite ampliar. Buen potencial.')
  ok('en prosa, "no aplica" no borra la oración', /no aplica/.test(limpiarTextoLibre('La restricción de altura no aplica a este predio por estar fuera del polígono.')))
  ok('si todo era interno -> null', limpiarTextoLibre('No informado en la normativa entregada.') === null)
}

console.log('\n4) LO QUE SE LE PASA AL MODELO')
{
  const p = normativaParaPrompt({ zona: 'U-PVEV/E-Ae2', nombre: null, uso: null, densidad: 'media', predial_min: null, constructibilidad: null, fuente: 'heuristica_codigo' })
  ok('no viaja el campo interno "fuente"', !('fuente' in p) && !/heur/i.test(JSON.stringify(p)), { p })
  ok('no viajan parámetros en null', Object.values(p).every((v) => v != null) && JSON.stringify(Object.keys(p)) === '["zona","densidad"]', { p })
  const q = normativaParaPrompt({ zona: 'E-Ab3', nombre: 'Baja', uso: 'Residencial', densidad: 'baja', predial_min: 500, constructibilidad: 0.8, fuente: 'ordenanza' })
  ok('lo conocido viaja completo', q.superficie_predial_minima_m2 === 500 && q.constructibilidad === 0.8 && q.uso_suelo === 'Residencial' && q.nombre_zona === 'Baja', { q })
}

console.log('\n5) BLOQUE COMPLETO — el caso del departamento de Luis Carrera')
{
  const pr = limpiarPlanRegulador({
    zona: 'U-PVEV/E-Ae2', nombre_zona: null,
    uso_suelo: 'No informado en la normativa oficial entregada; referencialmente uso residencial acorde a edificio de departamentos en Vitacura',
    altura_max_pisos: 0, altura_max_m: 0, coef_constructibilidad: 'No informado', coef_ocupacion_suelo: 'No informado', densidad_max: 'No informada',
    adosamiento: 'No informado', antejardin_m: 0, superficie_predial_minima_m2: null,
    observaciones: 'Zona U-PVEV/E-Ae2 · fuente: Plan Regulador. La zona U-PVEV/E-Ae2 proviene de una identificación heurística y no incluye parámetros normativos detallados.',
    impacto_valor: 'Neutro: es un departamento en copropiedad ya construida y la normativa de la zona no altera su valor de mercado.',
  })
  const todo = JSON.stringify(pr)
  ok('no queda ningún texto interno', !/no informad|heur|entregada|null m²/i.test(todo), { pr })
  ok('los parámetros sin dato quedan en null (la tarjeta los omite)', pr.coef_constructibilidad === null && pr.coef_ocupacion_suelo === null && pr.densidad_max === null && pr.altura_max_pisos === null && pr.adosamiento === null)
  ok('zona e impacto en el valor se conservan', pr.zona === 'U-PVEV/E-Ae2' && /^Neutro:/.test(pr.impacto_valor))
  ok('un bloque nulo no rompe', limpiarPlanRegulador(null) === null)
}

console.log('\n5b) BLOQUE CON DATOS OFICIALES — el caso de La Llavería 1779 (lo que se ve en producción)')
{
  const obs = 'Superficie predial mínima ~500 m² · fuente: Plan Regulador (Ordenanza). El mínimo rige para nuevas subdivisiones: este predio ya está subdividido e inscrito, por lo que puede demolerse y construirse una vivienda nueva. No es apto para proyecto inmobiliario (subdivisión o más de una vivienda).'
  const canon = 'Terreno bajo el predial mínimo: apto para reponer una vivienda, no para proyecto inmobiliario.'
  const pr = limpiarPlanRegulador({
    zona: 'U-PVEV/E-Ab3', nombre_zona: 'U-PVEV/E-Ab3',
    uso_suelo: 'Residencial (vivienda), según zonificación comunal de Vitacura; uso específico no detallado en la ordenanza consultada',
    altura_max_pisos: 0, coef_constructibilidad: 0.8, coef_ocupacion_suelo: 'No informado en la normativa entregada',
    densidad_max: 'No informada en la normativa entregada', superficie_predial_minima_m2: 500, observaciones: obs, impacto_valor: canon,
  })
  ok('los datos oficiales no se tocan (constructibilidad 0.8, predial 500)', pr.coef_constructibilidad === 0.8 && pr.superficie_predial_minima_m2 === 500, { pr })
  ok('los textos fijos del sistema quedan intactos', pr.observaciones === obs && pr.impacto_valor === canon, { pr })
  ok('ocupación de suelo y densidad sin dato -> null', pr.coef_ocupacion_suelo === null && pr.densidad_max === null)
  ok('uso de suelo sin la coletilla, y sin el 0 de altura', pr.uso_suelo === 'Residencial (vivienda), según zonificación comunal de Vitacura' && pr.altura_max_pisos === null, { pr })
}

console.log('\n6) COLINA')
{
  ok('Colina tiene código SII 14201 (verificado en Data Inmobiliaria)', COD_COMUNA[normalizaComuna('Colina')] === 14201)
  ok('las comunas que ya estaban no cambiaron', COD_COMUNA.VITACURA === 15160 && COD_COMUNA['LO BARNECHEA'] === 15161 && COD_COMUNA['LAS CONDES'] === 15108)
  ok('no hay códigos repetidos', new Set(Object.values(COD_COMUNA)).size === Object.keys(COD_COMUNA).length)
}

if (fail) { console.log(`\n${fail} TEST(S) DE PLAN REGULADOR / COLINA FALLARON`); process.exit(1) }
console.log('\nTODOS LOS TESTS DE PLAN REGULADOR Y COLINA PASARON')
