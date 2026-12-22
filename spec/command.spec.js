import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

describe('the sgmj001-to-dims command', () => {
  let folder
  const run = (...args) => spawnSync(process.execPath, ['bin/sgmj001-to-dims.js', ...args], { encoding: 'utf8' })

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'convert-'))
    writeFileSync(join(folder, 'Extract.TXT'), 'PreDir,StreetName,StreetType,PostDir,HouseNumLo,Zip,PrecinctID\n,Pine,St,,5,95999,1001\n')
  })

  afterEach(() => rmSync(folder, { recursive: true }))

  it('writes the ranges beside the extract', () => {
    expect(run(join(folder, 'Extract.TXT')).stdout).toContain('1 addresses became 1 street ranges.')
    expect(readFileSync(join(folder, 'Extract-ranges.csv'), 'utf8')).toContain('PINE,ST,--,95999,5,5,O,1001')
  })

  it('writes to another name when given one', () => {
    run(join(folder, 'Extract.TXT'), join(folder, 'other.csv'))
    expect(existsSync(join(folder, 'other.csv'))).toBe(true)
  })

  it('says so when the file is missing', () => {
    expect(run(join(folder, 'Nope.TXT'))).toMatchObject({ status: 1, stderr: expect.stringContaining("There's no file at") })
  })

  it('explains itself without a file', () => {
    expect(run()).toMatchObject({ status: 1, stdout: expect.stringContaining('Usage: npx sgmj001-to-dims') })
  })
})
