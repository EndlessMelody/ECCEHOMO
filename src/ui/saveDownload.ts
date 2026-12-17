export async function downloadSave(filename: string, read: () => string | null | Promise<string | null>) {
  let content: string | null
  try {
    content = await read()
  } catch {
    return 'Không thể xuất bản lưu.'
  }
  if (content === null) return 'Không có bản lưu để xuất.'
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return ''
}
