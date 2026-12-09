// test/valentina.test.mjs — parte de `npm test`
// Reacción de Valentina al "precio en mente" del vendedor. Regla: lo que dice
// el mensaje tiene que ser VERDAD frente al rango que el cliente ve en pantalla.
import { seleccionarRamo, valorizacionValentina, parseExpectativaUF } from '../app/lib/valentina-valorizacion.js'

let fail = 0
const ok = (name, cond, extra) => {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + name + (cond ? '' : '\n         ' + JSON.stringify(extra)))
  if (!cond) fail++
}
const txt = (r) => r.mensajes.join(' ')

console.log('\n1) CASO REAL 9-dic-2026 — Luis Carrera 2870 dp 403 (rango 28.094–32.324, cifra 35.000)')
{
  const base = { comuna: 'Vitacura', tipo: 'departamento', bandaMinUF: 28094, bandaMaxUF: 32324, precioSugeridoUF: 32324, confianza: 'Alta',
    comparables: [{ m2: 300, precio_uf: 29000 }, { m2: 320, precio_uf: 31000 }] }
  const r = valorizacionValentina({ ...base, expectativaUF: parseExpectativaUF('35000 UF') })
  ok('35.000 UF queda en el ramo "apenas_sobre" (antes: "alineado")', r.ramo === 'apenas_sobre', { ramo: r.ramo })
  ok('ya NO dice que la cifra cae dentro del rango', !/dentro de ese rango/i.test(txt(r)) && !/excelente criterio/i.test(txt(r)), { t: txt(r) })
  ok('dice que queda SOBRE el rango y cuánto (8%)', /queda sobre ese rango/.test(txt(r)) && /8% por encima del techo/.test(txt(r)), { t: txt(r) })
  ok('muestra la cifra del cliente y la recomendación', /35\.000 UF/.test(txt(r)) && /32\.324 UF/.test(txt(r)), { t: txt(r) })
}

console.log('\n2) LÍMITES DEL RANGO')
{
  const min = 28094.4, max = 32324.4
  ok('dentro del rango -> alineado', seleccionarRamo(30000, min, max) === 'alineado')
  ok('igual al techo que se muestra (32.324) -> alineado', seleccionarRamo(32324, min, max) === 'alineado')
  ok('igual al piso que se muestra (28.094) -> alineado', seleccionarRamo(28094, min, max) === 'alineado')
  ok('1 UF sobre el techo -> apenas_sobre', seleccionarRamo(32325, min, max) === 'apenas_sobre')
  ok('1 UF bajo el piso -> apenas_bajo', seleccionarRamo(28093, min, max) === 'apenas_bajo')
  ok('+10% sobre el techo todavía es apenas_sobre', seleccionarRamo(35556, min, max) === 'apenas_sobre')
  ok('más de +10% -> sobre', seleccionarRamo(35600, min, max) === 'sobre')
  ok('más de 3% bajo el piso -> bajo', seleccionarRamo(27000, min, max) === 'bajo')
  ok('sin cifra -> sin_idea', seleccionarRamo(null, min, max) === 'sin_idea' && seleccionarRamo(0, min, max) === 'sin_idea')
}

console.log('\n3) CADA MENSAJE ES COHERENTE CON SU RAMO')
{
  const base = { comuna: 'Vitacura', tipo: 'casa', bandaMinUF: 12163, bandaMaxUF: 13993, precioSugeridoUF: 13993, confianza: 'Alta', comparables: [] }
  const dentro = valorizacionValentina({ ...base, expectativaUF: 13000 })
  ok('alineado: afirma "dentro de ese rango" y es verdad', dentro.ramo === 'alineado' && /dentro de ese rango/.test(txt(dentro)))
  const apenasBajo = valorizacionValentina({ ...base, expectativaUF: 12000 })
  ok('apenas_bajo: dice que queda bajo el rango, con el %', apenasBajo.ramo === 'apenas_bajo' && /queda bajo ese rango: 1% por debajo del piso/.test(txt(apenasBajo)), { t: txt(apenasBajo) })
  const justo = valorizacionValentina({ ...base, expectativaUF: 14000 })
  ok('diferencia mínima: "menos de 1%" en vez de "0%"', justo.ramo === 'apenas_sobre' && /menos de 1% por encima/.test(txt(justo)) && !/\b0%/.test(txt(justo)), { t: txt(justo) })
  const sobre = valorizacionValentina({ ...base, expectativaUF: 17000 })
  ok('sobre: mantiene el mensaje franco de siempre', sobre.ramo === 'sobre' && /por encima de ese rango/.test(txt(sobre)))
  const bajo = valorizacionValentina({ ...base, expectativaUF: 10000 })
  ok('bajo: mantiene el mensaje de siempre', bajo.ramo === 'bajo' && /conservadora/.test(txt(bajo)))
  const sin = valorizacionValentina({ ...base, expectativaUF: null })
  ok('sin cifra: mantiene el mensaje de siempre', sin.ramo === 'sin_idea' && /Permíteme orientarte/.test(txt(sin)))
  for (const r of [dentro, apenasBajo, justo, sobre, bajo, sin]) {
    if (/null|undefined|NaN/.test(txt(r))) { ok('ningún mensaje muestra null/undefined/NaN (' + r.ramo + ')', false, { t: txt(r) }) }
  }
  ok('ningún mensaje muestra null/undefined/NaN', true)
}

console.log('\n4) SIN RANGO VÁLIDO NO SE AFIRMA NADA')
{
  for (const [min, max] of [[NaN, NaN], [undefined, undefined], [0, 0], [null, 1000]]) {
    const r = valorizacionValentina({ comuna: 'Vitacura', tipo: 'casa', bandaMinUF: min, bandaMaxUF: max, precioSugeridoUF: max, expectativaUF: 35000 })
    ok(`rango ${min}–${max}: sin mensajes y sin "NaN"`, r.ramo === 'sin_rango' && r.mensajes.length === 0, { r })
  }
}

if (fail) { console.log(`\n${fail} TEST(S) DE VALENTINA FALLARON`); process.exit(1) }
console.log('\nTODOS LOS TESTS DE VALENTINA PASARON')
