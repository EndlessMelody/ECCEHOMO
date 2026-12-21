import {crc32} from 'node:zlib'

export function zipFiles(files) {
  const local = [], central = []
  let offset = 0, indexSize = 0
  for (const [path,body] of [...files].sort(([a],[b])=>a<b?-1:a>b?1:0)) {
    const name = Buffer.from(path,'utf8')
    const checksum = crc32(body)
    const head = Buffer.alloc(30)
    head.writeUInt32LE(0x04034b50,0)
    head.writeUInt16LE(20,4)
    head.writeUInt16LE(0x800,6)
    head.writeUInt16LE(33,12)
    head.writeUInt32LE(checksum,14)
    head.writeUInt32LE(body.length,18)
    head.writeUInt32LE(body.length,22)
    head.writeUInt16LE(name.length,26)
    const item = Buffer.alloc(46)
    item.writeUInt32LE(0x02014b50,0)
    item.writeUInt16LE(20,4)
    head.copy(item,6,4,28)
    item.writeUInt32LE(offset,42)
    offset += head.length + name.length + body.length
    indexSize += item.length + name.length
    local.push(head,name,body)
    central.push(item,name)
  }
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50,0)
  end.writeUInt16LE(files.size,8)
  end.writeUInt16LE(files.size,10)
  end.writeUInt32LE(indexSize,12)
  end.writeUInt32LE(offset,16)
  return Buffer.concat([...local,...central,end])
}
