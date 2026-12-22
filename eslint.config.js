import neostandard from 'neostandard'

export default [
  ...neostandard({ env: ['browser', 'node'], globals: ['context'] }),
  { ignores: ['coverage'] }
]
