import {readdirSync, readFileSync, lstatSync, realpathSync, mkdirSync, writeFileSync} from 'node:fs'
import {join, resolve, dirname, isAbsolute, relative, sep} from 'node:path'

const component = /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/
export const maxFile = 4 * 1024 * 1024

export function readFile(path) {
  const info = lstatSync(path)
  if (!info.isFile() || info.isSymbolicLink() || info.size > maxFile) {
    throw Error('Expected a regular file under 4 MiB: '+path)
  }
  return readFileSync(path)
}

export function canonicalRoot(path) {
  if (realpathSync(path)!==resolve(path)) throw Error('Resolve the kit directory to its ordinary path before continuing.')
  return resolve(path)
}

export function safeDirectory(root, path, create = false) {
  const inner = relative(root,path)
  if (isAbsolute(inner) || inner==='..' || inner.startsWith('..'+sep)) throw Error('Output must stay inside the kit.')
  let current = root
  for (const part of inner.split(sep).filter(Boolean)) {
    if (!component.test(part)) throw Error('Unsupported path component: '+part)
    current = join(current,part)
    let info
    try { info=lstatSync(current) }
    catch (error) {
      if (error.code!=='ENOENT' || !create) throw error
      mkdirSync(current)
      info=lstatSync(current)
    }
    if (info.isSymbolicLink() || !info.isDirectory()) throw Error('Expected an ordinary directory: '+current)
  }
  return current
}

export function addFiles(target, path, namespace = '', type = /\.(?:mjs|mts|js|ts|json|md)$/i) {
  const visit = (actual, prefix, depth) => {
    if (depth>8) throw Error('Extension directory nesting exceeds eight levels.')
    for (const entry of readdirSync(actual,{withFileTypes:true})) {
      if (!component.test(entry.name) || entry.name.length>100 || entry.name.endsWith('.')) throw Error('Unsupported path: '+entry.name)
      const source = join(actual,entry.name)
      const relative = prefix+entry.name
      if (entry.isSymbolicLink()) throw Error('Links are unsupported: '+relative)
      if (entry.isDirectory()) visit(source,relative+'/',depth+1)
      else {
        if (!type.test(relative) || !entry.isFile()) throw Error('Unsupported artifact file: '+relative)
        if (target.size>=256) throw Error('Extension package cannot exceed 256 files.')
        target.set(relative,readFile(source))
      }
    }
  }
  visit(path,namespace,0)
  const bytes = [...target.values()].reduce((sum,file)=>sum+file.length,0)
  if (bytes>16*1024*1024) throw Error('Extension package cannot exceed 16 MiB.')
}

export function writeNewDirectory(root, path, files) {
  safeDirectory(root,dirname(path),true)
  mkdirSync(path)
  for (const [relative,body] of files) {
    const file = join(path,...relative.split('/'))
    safeDirectory(root,dirname(file),true)
    writeFileSync(file,body,{flag:'wx'})
  }
}
