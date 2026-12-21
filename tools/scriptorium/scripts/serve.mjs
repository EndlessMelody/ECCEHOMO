import { createServer } from 'node:http'
import { readFileSync, realpathSync } from 'node:fs'
import { dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const root = realpathSync(resolve(packageDir, process.argv.includes('--dist') ? 'dist' : '.'))
const portIndex = process.argv.indexOf('--port')
const port = portIndex === -1 ? 5187 : Number(process.argv[portIndex + 1])
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid local port')

const types = {'.html':'text/html', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.woff2':'font/woff2'}
createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; connect-src 'self'")
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end()
    return
  }
  try {
    let path = decodeURIComponent(req.url.split('?')[0])
    if (path === '/') path = '/index.html'
    if (!/^\/(?:index\.html|assets\/[a-zA-Z0-9./_-]+|src\/[a-zA-Z0-9./_-]+)$/.test(path) || path.split('/').some(part => part === '..' || part === '.')) throw Error('Forbidden')
    const source = realpathSync(resolve(root, '.' + path))
    const inner = relative(root, source)
    if (isAbsolute(inner) || inner === '..' || inner.startsWith('..' + sep) || !types[extname(source)]) throw Error('Forbidden')
    const body = readFileSync(source)
    res.writeHead(200, {'Content-Type': types[extname(source)] + (extname(source) === '.woff2' ? '' : '; charset=utf-8')})
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch {
    res.writeHead(404).end('Not found.')
  }
}).listen(port, '127.0.0.1', () => console.log('SCRIPTORIUM http://127.0.0.1:' + port))
