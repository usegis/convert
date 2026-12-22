# Convert a street extract

The SGMJ001 street extract lists every address in a county with its precinct, so the file is often too big to email.
This turns the extract into a short list of street ranges, usually about 1 MB or less.

There are two ways to run the conversion, and both keep the file on your computer.

## In the browser

Open [usegis.org/convert](https://usegis.org/convert), choose the file, and download the new one. There's nothing to
install, and nothing is uploaded: the page works with the network turned off once it's open, and its security policy
blocks every connection.

## From the command line

With [Node.js](https://nodejs.org) 20 or later:

```bash
npx sgmj001-to-dims SGMJ001_StreetExtract.TXT
```

That writes `SGMJ001_StreetExtract-ranges.csv` beside the extract. Give a second name to write somewhere else.

## The new file

Each row is a run of house numbers on one side of a street in one precinct. The file has eight columns from DIMS's
Street Detail Full report (300.11), the ones an address lookup needs:

```
Street,Type,Direction,Zip,From,To,Side,Precinct
JUNIPER,LN,--,95999,101,199,O,1001
JUNIPER,LN,--,95999,102,198,E,1002
PINE,ST,N--,95999,1,85,O,1001
```

- **Side** is `O` for odd numbers and `E` for even.
- **Direction** is the one before the street's name, then `--`, then the one after.
- **Precinct** includes the portion when the extract has one, as in `1001-2`.
- An address in two precincts gets a row for each.
- House numbers more than 100 apart start a new range, so a range never spans a long stretch with no addresses.

Rows with no house number or no precinct are left out, and counted. The extract can be tab-separated or
comma-separated.

## Development

```bash
npm install
```

```bash
make check
```

That runs the linter, checks the page's HTML, and runs every spec at 100% coverage of the converter. To try the page,
run `make serve` and open <http://localhost:8321>.

The page and the command share one file, [public/convert.js](public/convert.js), which is served as written, with no
build step, so anyone can read exactly what runs.

## License

[MIT](LICENSE)
