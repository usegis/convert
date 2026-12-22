#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { convert, fileSize, rangesName } from '../public/convert.js'

const [input, output] = process.argv.slice(2)
if (!input || input.startsWith('-')) {
  console.log('Usage: npx sgmj001-to-dims <SGMJ001 street extract> [ranges.csv]')
  process.exit(1)
}
try {
  const bytes = readFileSync(input)
  const { csv, addresses, ranges, skipped } = convert(bytes)
  const path = output ?? join(dirname(input), rangesName(basename(input)))
  writeFileSync(path, csv)
  console.log(`${addresses.toLocaleString('en')} addresses became ${ranges.toLocaleString('en')} street ranges.`)
  if (skipped) console.log(`${skipped.toLocaleString('en')} rows were left out, with no house number or no precinct.`)
  console.log(`${path}: ${fileSize(Buffer.byteLength(csv))}, from ${fileSize(bytes.length)}`)
} catch (error) {
  console.error(error.code === 'ENOENT' ? `There's no file at ${error.path}` : error.message)
  process.exit(1)
}
