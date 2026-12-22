import { beforeEach, describe, expect, it } from 'vitest'
import { justBeforeEach } from 'penultimate'
import { HEADER, convert, fileSize, rangesName } from '../public/convert.js'

// A made-up county's extract, with a few of the report's columns in their own order.
const COLUMNS = ['sPreDir', 'szStreetName', 'sStreetSuffix', 'sPostDir', 'sSideCode', 'lHouseNumLo', 'lHouseNumHi', 'sZip',
  'szAddrTypeDesc', 'szParcel', 'szGISID', 'sPrecinctID', 'sPrecinctPortion', 'szPrecinctName']
const HOME = { szStreetName: 'Juniper', sStreetSuffix: 'Ln  ', sZip: '95999', sPrecinctID: '1001  ' }
const home = (values) => COLUMNS.map((name) => ({ ...HOME, ...values })[name] ?? '').join('\t')

describe('converting a street extract', () => {
  let lines
  let result
  const rows = () => result.csv.trim().split('\r\n').slice(1)

  beforeEach(() => {
    lines = [
      COLUMNS.join('\t'),
      home({ lHouseNumLo: '101', lHouseNumHi: '101' }),
      home({ lHouseNumLo: '103', lHouseNumHi: '103', sZip: '95999-1234' }),
      home({ lHouseNumLo: '102', lHouseNumHi: '102', sPrecinctID: '1002' }),
      ''
    ]
  })

  justBeforeEach(() => { result = convert(Buffer.from(lines.join('\r\n'), 'latin1')) })

  it('starts with the column names', () => {
    expect(result.csv.split('\r\n')[0]).toBe(HEADER.join(','))
  })

  it('writes a range for each side of the street, in capitals, with a five-digit zipcode', () => {
    expect(rows()).toEqual(['JUNIPER,LN,--,95999,101,103,O,1001', 'JUNIPER,LN,--,95999,102,102,E,1002'])
  })

  it('counts the addresses and the ranges', () => {
    expect(result).toMatchObject({ addresses: 3, ranges: 2, skipped: 0 })
  })

  context('with a direction before or after the name', () => {
    beforeEach(() => {
      lines.push(home({ sPreDir: 'N', szStreetName: 'Pine', lHouseNumLo: '5' }))
      lines.push(home({ szStreetName: 'Oak', sPostDir: 'W', lHouseNumLo: '7' }))
    })

    it('puts each on its side of the dashes', () => {
      expect(rows()).toContain('PINE,LN,N--,95999,5,5,O,1001')
      expect(rows()).toContain('OAK,LN,--W,95999,7,7,O,1001')
    })
  })

  context('with the same street in other zipcodes and types', () => {
    beforeEach(() => {
      lines.push(home({ lHouseNumLo: '1', sZip: '95998' }))
      lines.push(home({ lHouseNumLo: '1', sStreetSuffix: 'Ct' }))
    })

    it('sorts by street, type, direction and zipcode, then by number', () => {
      expect(rows().map((row) => row.split(',').slice(1, 5).join(' '))).toEqual([
        'CT -- 95999 1', 'LN -- 95998 1', 'LN -- 95999 101', 'LN -- 95999 102'
      ])
    })
  })

  context('when the next number is far away', () => {
    beforeEach(() => { lines.push(home({ lHouseNumLo: '205' })) })

    it('starts another range', () => {
      expect(rows()).toContain('JUNIPER,LN,--,95999,205,205,O,1001')
    })
  })

  context('when an address is a mail drop', () => {
    beforeEach(() => { lines.push(home({ lHouseNumLo: '105', szAddrTypeDesc: 'Mail Drop' })) })

    it('keeps the address', () => {
      expect(rows()).toContain('JUNIPER,LN,--,95999,101,105,O,1001')
    })
  })

  context('with rows that have no house number or no precinct', () => {
    beforeEach(() => {
      lines.push(home({ lHouseNumLo: '0' }), home({ lHouseNumLo: '' }), home({ lHouseNumLo: '107', sPrecinctID: '' }))
    })

    it('leaves them out, and counts them', () => {
      expect(result).toMatchObject({ addresses: 3, ranges: 2, skipped: 3 })
    })
  })

  context('with a row that covers a run of house numbers', () => {
    context('on one side of the street', () => {
      beforeEach(() => {
        lines.push(home({ szStreetName: 'Pine', lHouseNumLo: '11', lHouseNumHi: '15', sSideCode: 'O' }))
        lines.push(home({ szStreetName: 'Pine', lHouseNumLo: '20', lHouseNumHi: '24', sSideCode: 'E' }))
      })

      it('writes the whole run on that side only', () => {
        expect(rows().slice(2)).toEqual(['PINE,LN,--,95999,11,15,O,1001', 'PINE,LN,--,95999,20,24,E,1001'])
      })
    })

    context('on both sides of the street', () => {
      beforeEach(() => { lines.push(home({ szStreetName: 'Pine', lHouseNumLo: '1', lHouseNumHi: '6', sSideCode: 'B' })) })

      it('writes a range for each side', () => {
        expect(rows().slice(2)).toEqual(['PINE,LN,--,95999,1,5,O,1001', 'PINE,LN,--,95999,2,6,E,1001'])
      })
    })
  })

  context('with a precinct divided into portions', () => {
    beforeEach(() => {
      lines.push(home({ szStreetName: 'Pine', lHouseNumLo: '5', sPrecinctPortion: '1' }))
      lines.push(home({ szStreetName: 'Pine', lHouseNumLo: '7', sPrecinctPortion: '2' }))
    })

    it('names each precinct with its portion', () => {
      expect(rows().slice(2)).toEqual(['PINE,LN,--,95999,5,5,O,1001-1', 'PINE,LN,--,95999,7,7,O,1001-2'])
    })
  })

  context('when a stray tab in the parcel number shifts the columns after it', () => {
    beforeEach(() => { lines.push(home({ szStreetName: 'Pine', lHouseNumLo: '5', szParcel: '\t999-000-001', sPrecinctPortion: '2' })) })

    it('reads the precinct and portion from where they landed', () => {
      expect(rows()).toContain('PINE,LN,--,95999,5,5,O,1001-2')
    })
  })

  context('when an address is in two precincts', () => {
    beforeEach(() => {
      lines.push(home({ lHouseNumLo: '103', sPrecinctID: '1003' }), home({ lHouseNumLo: '105' }))
    })

    it('writes the address once for each precinct, and no range crosses it', () => {
      expect(rows().slice(0, 2)).toEqual(['JUNIPER,LN,--,95999,101,101,O,1001', 'JUNIPER,LN,--,95999,102,102,E,1002'])
      expect(rows().slice(2)).toEqual([
        'JUNIPER,LN,--,95999,103,103,O,1001', 'JUNIPER,LN,--,95999,103,103,O,1003', 'JUNIPER,LN,--,95999,105,105,O,1001'
      ])
    })
  })

  context('from an export with plain column names, commas and quotes', () => {
    beforeEach(() => {
      lines = [
        '"PreDir","StreetName","StreetType","PostDir","HouseNumLo","Zip","PrecinctID"',
        ',"Highway 1, Ridge",,,"200","95999","2001"',
        ',"The ""Y""","Rd",,"9","95999","2001"'
      ]
    })

    it('reads it the same way, quoting a name with a comma or a quote', () => {
      expect(rows()).toEqual(['"HIGHWAY 1, RIDGE",,--,95999,200,200,E,2001', '"THE ""Y""",RD,--,95999,9,9,O,2001'])
    })
  })

  context('with an accented street name', () => {
    beforeEach(() => { lines.push(home({ szStreetName: 'Cañada', lHouseNumLo: '5' })) })

    it('keeps the accent', () => {
      expect(rows()).toContain('CAÑADA,LN,--,95999,5,5,O,1001')
    })
  })
})

describe('converting some other file', () => {
  it('says which columns are missing', () => {
    expect(() => convert(Buffer.from('StreetName,Zip\nJuniper,95999'))).toThrow(
      "This isn't an SGMJ001 street extract: no HouseNumLo, PrecinctID, StreetType, PreDir, PostDir column.")
  })
})

describe('naming the new file', () => {
  it('adds -ranges to the name', () => {
    expect(rangesName('SGMJ001_StreetExtract.TXT')).toBe('SGMJ001_StreetExtract-ranges.csv')
  })

  it('drops a doubled extension', () => {
    expect(rangesName('Extract.TXT.txt')).toBe('Extract-ranges.csv')
  })
})

describe('showing a file size', () => {
  it('uses KB below a megabyte, and MB from there', () => {
    expect([fileSize(144_911), fileSize(64_689_728)]).toEqual(['145 KB', '64.7 MB'])
  })
})
