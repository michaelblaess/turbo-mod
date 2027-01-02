// Joins the sources in src/ into the one file Claude Code loads, hooks/register.tsx.
//
// The plugin directory of Anthropic follows `$` only into functions of the same file. So the
// sources stay split by topic and this script puts them together, with types and comments.
//
//   node tools/build.mjs          writes hooks/register.tsx
//   node tools/build.mjs --check  writes nothing, fails if the file is not up to date

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SRC = join(ROOT, 'src')
const ENTRY = join(SRC, 'register.tsx')
const TARGET = join(ROOT, 'hooks', 'register.tsx')

const IMPORT = /^import (type )?\{([^}]*)\} from '([^']+)'\n/gm
const DECLARED = /^(?:export )?(?:async )?(?:const|let|var|function|type|interface|class|enum) +([A-Za-z_$][\w$]*)/
// One line, the same in every file: each source names the values it reads and writes
const ATOM = /^const [A-Za-z]+ = atom\(.*\)$/

const fail = message => {
  console.error(`build: ${message}`)
  process.exit(1)
}

const nameOf = path => relative(ROOT, path).replaceAll('\\', '/')

const readSource = path => {
  for (const candidate of [path, `${path}.ts`, `${path}.tsx`]) {
    try {
      return { path: candidate, text: readFileSync(candidate, 'utf8').replaceAll('\r\n', '\n') }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  }

  return fail(`${nameOf(path)} does not exist`)
}

/** Names taken from a module outside of src/, by module: { types, values }. */
const outside = new Map()
const done = new Map()
const order = []

const visit = (path, chain) => {
  const { path: found, text } = readSource(path)
  if (chain.includes(found)) fail(`circular import: ${[...chain, found].map(nameOf).join(' -> ')}`)
  if (done.has(found)) return

  for (const [, isType, names, from] of text.matchAll(IMPORT)) {
    if (/\bas\b|\btype\b/.test(names)) fail(`${nameOf(found)}: no "as" or inline "type" in an import: ${names.trim()}`)

    const target = from.startsWith('.') ? resolve(dirname(found), from) : from
    if (target.startsWith(SRC)) {
      // Only types may point back, they are gone when the file runs
      if (!isType) visit(target, [...chain, found])
      continue
    }

    const module = from.startsWith('.') ? relative(dirname(TARGET), target).replaceAll('\\', '/') : from
    const known = outside.get(module) ?? { types: new Set(), values: new Set() }
    for (const name of names.split(',').map(one => one.trim())) {
      if (name.length > 0) (isType ? known.types : known.values).add(name)
    }
    outside.set(module, known)
  }

  const body = text.replace(IMPORT, '').trim()
  if (/^import\b/m.test(body)) fail(`${nameOf(found)}: an import this script does not understand`)
  done.set(found, body)
  order.push(found)
}

visit(ENTRY, [])

const owners = new Map()
const atoms = new Map()
const parts = order.map(path => {
  const lines = []
  for (const line of done.get(path).split('\n')) {
    const name = line.match(DECLARED)?.[1]
    if (name !== undefined) {
      if (ATOM.test(line) && atoms.has(name)) {
        if (atoms.get(name) !== line) fail(`${nameOf(path)}: ${name} differs from the one in ${owners.get(name)}`)
        continue
      }
      // Overloads aside, a name belongs to one source
      if (owners.has(name)) fail(`${nameOf(path)}: ${name} is already taken by ${owners.get(name)}`)
      owners.set(name, nameOf(path))
      if (ATOM.test(line)) atoms.set(name, line)
    }
    if (/^export (?:\{|\*|default)/.test(line)) fail(`${nameOf(path)}: unknown kind of export: ${line}`)
    lines.push(path === ENTRY ? line : line.replace(/^export /, ''))
  }

  return `// ---- ${nameOf(path)} ----\n\n${lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()}\n`
})

// The directory wants the name of a function that takes `$` only once in the file, a variable inside
// another function counts as well. And it misses such a function right after a type that ends in `>`.
const joined = parts.join('\n')
for (const [, name] of joined.matchAll(/^(?:export )?(?:async )?function (\w+)(?:<[^>]*>)?\(\s*\$:/gm)) {
  const again = new RegExp(`\\b(?:const|let|var|function)\\s+(?:[{[][^=\\n]*\\b)?${name}\\b`, 'g')
  if ((joined.match(again) ?? []).length > 1) fail(`${owners.get(name)}: another source declares ${name} as well`)
}

let typeBefore = ''
for (const line of joined.split('\n')) {
  // Blank lines and comments do not count as something in between
  if (/^\s*(?:$|\/\/|\/\*|\*)/.test(line)) continue

  const taker = line.match(/^(?:export )?(?:async )?function (\w+)\(\s*(?:\$:|$)/)?.[1]
  if (typeBefore !== '' && taker !== undefined) {
    fail(`${owners.get(taker)}: ${taker} follows the type ${typeBefore}, put something else between them`)
  }
  typeBefore = line.endsWith('>') ? (line.match(/^type (\w+)/)?.[1] ?? '') : ''
}

const list = names => [...names].sort().join(', ')
const imports = [...outside].flatMap(([module, { types, values }]) => [
  ...(types.size > 0 ? [`import type { ${list(types)} } from '${module}'`] : []),
  ...(values.size > 0 ? [`import { ${list(values)} } from '${module}'`] : []),
])
const result = `// Generated from src/ by tools/build.mjs, do not edit. Changes belong in src/.\n\n${imports.join('\n')}\n\n${parts.join('\n')}`

if (process.argv.includes('--check')) {
  let current = ''
  try {
    current = readFileSync(TARGET, 'utf8').replaceAll('\r\n', '\n')
  } catch {
    // Missing counts as out of date
  }
  if (current !== result) fail('hooks/register.tsx is not up to date, run: npm run build')
  console.log(`hooks/register.tsx is up to date, ${order.length} sources`)
} else {
  writeFileSync(TARGET, result)
  console.log(`hooks/register.tsx written, ${order.length} sources, ${result.split('\n').length} lines`)
}
