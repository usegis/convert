import { convert, fileSize, rangesName } from './convert.js'

const drop = document.querySelector('#drop')
const input = document.querySelector('#file')
const status = document.querySelector('#status')
const download = document.querySelector('#download')

async function start (file) {
  URL.revokeObjectURL(download.href)
  download.hidden = true
  status.className = ''
  status.textContent = `Converting ${file.name}…`
  await new Promise((resolve) => setTimeout(resolve, 50)) // lets the message show before the work begins
  try {
    const { csv, addresses, ranges, skipped } = convert(await file.arrayBuffer())
    const ready = new Blob([csv], { type: 'text/csv' })
    download.href = URL.createObjectURL(ready)
    download.download = rangesName(file.name)
    download.textContent = `Download ${download.download}`
    download.hidden = false
    const left = skipped ? ` ${skipped.toLocaleString('en')} rows were left out, with no house number or no precinct.` : ''
    status.textContent = `${fileSize(file.size)} is now ${fileSize(ready.size)}: ${addresses.toLocaleString('en')} addresses ` +
      `became ${ranges.toLocaleString('en')} street ranges.${left}`
  } catch (error) {
    status.className = 'problem'
    status.textContent = error.message
  }
}

input.addEventListener('change', () => {
  const [file] = input.files
  input.value = '' // so choosing the same file again still counts as a change
  if (file) start(file)
})

// The whole page takes a drop, so a near miss doesn't open the file in the browser instead.
document.addEventListener('dragover', (event) => {
  event.preventDefault()
  drop.classList.add('over')
})
document.addEventListener('dragleave', (event) => { if (!event.relatedTarget) drop.classList.remove('over') })
document.addEventListener('drop', (event) => {
  event.preventDefault()
  drop.classList.remove('over')
  const [file] = event.dataTransfer.files
  if (file) start(file)
})
