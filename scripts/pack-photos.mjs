// Locks the quiz pictures from show-photos/ into public/pictures.bin, which
// is safe to publish: without the key nobody can open it.
// The key exists only inside the two shortcuts written to show-photos/,
// which git ignores. Run again after changing a picture: the key stays.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { webcrypto as crypto } from 'node:crypto'

const SITE = 'https://marylai.github.io/yolkavision/'
const LINK = 'show-photos/Open the show.url'
const TEST_LINK = 'show-photos/Open the show (test with bots).url'

const pictures = {}
for (const dir of ['furniture', 'bar-book']) {
  for (const file of readdirSync(`show-photos/${dir}`)) {
    const match = /^(.+)\.(jpe?g|png)$/i.exec(file)
    if (!match) continue
    const type = match[2].toLowerCase() === 'png' ? 'png' : 'jpeg'
    pictures[match[1].toLowerCase()] = `data:image/${type};base64,${readFileSync(`show-photos/${dir}/${file}`).toString('base64')}`
  }
}

const known = existsSync(LINK) ? /#pics=([\w-]+)/.exec(readFileSync(LINK, 'utf8'))?.[1] : undefined
const raw = known ? Buffer.from(known, 'base64url') : crypto.getRandomValues(new Uint8Array(32))
const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt'])
const iv = crypto.getRandomValues(new Uint8Array(12))
const locked = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, Buffer.from(JSON.stringify(pictures)))
writeFileSync('public/pictures.bin', Buffer.concat([iv, Buffer.from(locked)]))

const shortcut = (query) => `[InternetShortcut]\r\nURL=${SITE}${query}#pics=${Buffer.from(raw).toString('base64url')}\r\n`
writeFileSync(LINK, shortcut(''))
writeFileSync(TEST_LINK, shortcut('?test'))
console.log(`${Object.keys(pictures).length} pictures locked, ${known ? 'same' : 'new'} key`)
