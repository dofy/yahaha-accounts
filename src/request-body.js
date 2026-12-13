export async function readSmallBody(request) {
  const reader = request.body?.getReader()
  if (!reader) return ''
  const chunks = []
  let length = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) return new Blob(chunks).text()
    length += value.length
    if (length > 4096) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
}
