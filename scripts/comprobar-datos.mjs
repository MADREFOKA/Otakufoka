/**
 * Contrasta datos/datos.json con Wikidata (CC0): qué nombres no se encuentran y en cuáles no coincide el sexo o el
 * pelo. Solo informa: Wikidata también se equivoca y no tiene a todos. Prueba además que siguen saliendo imágenes,
 * con unos pocos personajes. Uso: node scripts/comprobar-datos.mjs
 */
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from 'esbuild'

const d = JSON.parse(readFileSync('datos/datos.json', 'utf8'))
const UA = 'Otakufoka/0.2 (https://github.com/MADREFOKA/Otakufoka)'
const SEXO = { Q6581097: 'hombre', Q6581072: 'mujer', Q44148: 'hombre', Q43445: 'mujer' }
const PELO = { blond: 'rubio', black: 'negro', brown: 'castano', red: 'pelirrojo', orange: 'pelirrojo', white: 'blanco', gray: 'blanco', grey: 'blanco', silver: 'blanco', blue: 'azul', pink: 'rosa', green: 'verde', purple: 'morado', violet: 'morado', bald: 'calvo' }

const visto = new Map()
const nombres = [...new Set(d.personajes.flatMap((p) => [p.nombre, ...p.alias]))]
for (let i = 0; i < nombres.length; i += 60) {
  const valores = nombres.slice(i, i + 60).flatMap((n) => ['en', 'es', 'mul'].map((l) => `${JSON.stringify(n)}@${l}`)).join(' ')
  const q = `SELECT ?l ?s ?pl WHERE { VALUES ?l { ${valores} } ?i rdfs:label|skos:altLabel ?l; wdt:P1441|wdt:P1080 ?o. OPTIONAL { ?i wdt:P21 ?s } OPTIONAL { ?i wdt:P1884 ?p. ?p rdfs:label ?pl. FILTER(lang(?pl)="en") } }`
  const r = await fetch('https://query.wikidata.org/sparql', { method: 'POST', headers: { 'User-Agent': UA, Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ query: q }) })
  if (!r.ok) throw new Error(`Wikidata: HTTP ${r.status}`)
  for (const b of (await r.json()).results.bindings) {
    const v = visto.get(b.l.value) ?? { sexos: new Set(), pelos: new Set() }
    const s = b.s && SEXO[b.s.value.split('/').pop()]
    if (s) v.sexos.add(s)
    const p = b.pl && Object.entries(PELO).find(([k]) => b.pl.value.toLowerCase().startsWith(k))?.[1]
    if (p) v.pelos.add(p)
    visto.set(b.l.value, v)
  }
  await new Promise((s) => setTimeout(s, 1500))
}
const no = []
const difiere = []
for (const p of d.personajes) {
  const vs = [p.nombre, ...p.alias].map((n) => visto.get(n)).filter(Boolean)
  if (!vs.length) no.push(p.id)
  const sexos = vs.flatMap((v) => [...v.sexos])
  if (sexos.length && p.sexo !== 'otro' && !sexos.includes(p.sexo)) difiere.push(`${p.id}: sexo ${p.sexo} / ${[...new Set(sexos)]}`)
  const pelos = vs.flatMap((v) => [...v.pelos])
  if (pelos.length && !pelos.some((x) => p.pelo.includes(x))) difiere.push(`${p.id}: pelo ${p.pelo} / ${[...new Set(pelos)]}`)
}
console.log(`En Wikidata: ${d.personajes.length - no.length} de ${d.personajes.length}`)
console.log(`\nNo coinciden (${difiere.length}):\n${difiere.join('\n')}`)
console.log(`\nNo encontrados por su nombre (${no.length}):\n${no.join('\n')}`)

const { outputFiles } = await build({ entryPoints: ['src/main/nucleo/imagenes.ts'], bundle: true, write: false, format: 'esm', platform: 'node' })
const { Imagenes } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`)
// Lo que carga una pantalla del buscador: unos 40, repartidos por la lista.
const muestra = [...new Set(['dragon-ball/son-goku', 'inazuma-eleven/mark-evans', 'los-caballeros-del-zodiaco/seiya-de-pegaso', 'pokemon/ash-ketchum', ...d.personajes.filter((_, i) => i % 17 === 5).map((p) => p.id)])]
const l = muestra.map((id) => ({ p: d.personajes.find((p) => p.id === id), a: d.animes.find((a) => a.id === id.split('/')[0]) }))
const t0 = Date.now()
/** Apunta cada petición, para ver si AniList nos frena. */
const vigilada = async (u, i) => {
  const a = Date.now()
  const r = await fetch(u, i)
  console.log(`  petición a los ${((a - t0) / 1000).toFixed(1)} s: HTTP ${r.status}, ${Date.now() - a} ms, ${Object.keys(JSON.parse(i.body).variables).length} nombres, quedan ${r.headers.get('x-ratelimit-remaining')}, espera ${r.headers.get('retry-after')}`)
  return r
}
try {
  const r = await new Imagenes(mkdtempSync(join(tmpdir(), 'otk-')), vigilada).buscar(l)
  console.log(`\nImágenes: ${Object.keys(r).length} de ${l.length} en ${((Date.now() - t0) / 1000).toFixed(1)} s`)
  for (const id of muestra) console.log(`${id}: ${r[id] ?? '—'}`)
} catch (e) {
  console.log(`\nImágenes: ${e.message}`)
}
