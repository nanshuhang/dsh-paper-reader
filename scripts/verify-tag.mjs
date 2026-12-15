import fs from 'node:fs'

const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const tag = process.env.GITHUB_REF_NAME
if (tag !== `v${pkg.version}`) {
  throw new Error(`Tag ${tag} does not match package version ${pkg.version}`)
}
console.log(`Tag ${tag} matches package version ${pkg.version}`)
