// The one door to the feedback copy: the website, the couple's app, and the few
// database requests that app makes. Everything else in the database stays shut.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer, request as send } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'

/** Built into the couple's app, and replaced by the real address, which is new every time. */
export const placeholder = 'https://address.feedback.invalid'
/** On every answer from here, so a check from outside can tell that it got in. */
export const mark = 'x-feedback-copy'

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2',
}
// A phone has a share sheet and most computers don't, so there it copies the invitation.
const shareSheet = `<script>navigator.share ??= async ({ text }) => {
  await navigator.clipboard.writeText(text); alert('Copied. Paste it into a message, or open the link in it.') }</script>`

/** What the couple's app asks the database: to sign in, and to read. */
export const isDatabase = (method, path) =>
  (['GET', 'HEAD', 'OPTIONS'].includes(method) && /^\/(rest\/v1|storage\/v1\/object\/public\/venue-assets)\/[^.]/.test(path)) ||
  (['POST', 'OPTIONS'].includes(method) && /^\/auth\/v1\/(token|logout)$/.test(path)) ||
  (['GET', 'OPTIONS'].includes(method) && path === '/auth/v1/user')

export function createGateway({ webPort, databasePort, coupleFolder, publishableKey }) {
  const state = { address: '', open: false }

  function couple(path, response) {
    const file = normalize(join(coupleFolder, path.slice('/couple'.length)))
    const found = file.startsWith(coupleFolder + sep) && existsSync(file) && statSync(file).isFile()
    // A missing file is a screen of the app, unless it looks like a file.
    if (!found && extname(path)) return response.writeHead(404).end()
    const name = found ? file : join(coupleFolder, 'index.html')
    let body = readFileSync(name)
    if (/\.(js|html)$/.test(name)) body = body.toString().replaceAll(placeholder, state.address)
    if (name.endsWith('.html')) body = body.replace('<head>', `<head>${shareSheet}`)
    response.writeHead(200, { 'Content-Type': types[extname(name)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body)
  }

  const server = createServer((request, response) => {
    response.setHeader(mark, '1')
    response.setHeader('X-Robots-Tag', 'noindex, nofollow')
    if (!state.open) return response.writeHead(503).end('Not open yet.')
    let path
    try {
      path = decodeURIComponent(new URL(request.url, 'http://gateway').pathname)
    } catch {
      return response.writeHead(400).end()
    }
    // Nothing here needs these, and they can point somewhere that was not checked.
    if (/%2e%2e|\.\.|\\/i.test(path + request.url)) return response.writeHead(400).end()
    if (path === '/couple') return response.writeHead(302, { Location: '/couple/' }).end()
    if (path.startsWith('/couple/')) return couple(path, response)

    const database = isDatabase(request.method, path)
    const headers = {
      ...request.headers,
      // Set here, because a visitor could send any value.
      'x-forwarded-for': request.headers['cf-connecting-ip'] ?? request.socket.remoteAddress,
      'x-forwarded-host': request.headers.host,
      'x-forwarded-proto': new URL(state.address).protocol.slice(0, -1),
      ...(database && { apikey: publishableKey }),
    }
    const onward = send(
      { host: '127.0.0.1', port: database ? databasePort : webPort, method: request.method, path: request.url, headers },
      (answer) => {
        response.writeHead(answer.statusCode, answer.headers)
        answer.pipe(response)
      },
    )
    onward.on('error', () => (response.headersSent ? response.destroy() : response.writeHead(502).end('Please try again.')))
    response.on('close', () => onward.destroy())
    request.pipe(onward)
  })
  return { server, state }
}
