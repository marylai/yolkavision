/** Scales a photo down so its longer side is `max` pixels and returns it as JPEG. */
export async function shrink(file: Blob, max: number): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('not an image'))
      img.src = url
    })
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('could not encode'))), 'image/jpeg', 0.8),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Opens the front camera through the phone's own camera app and returns the photo, or null when cancelled. */
export function takePhoto(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.setAttribute('capture', 'user')
    // It must sit in the page: iPhones may drop a loose input, and the
    // photo with it, while the camera is open.
    input.hidden = true
    input.className = 'camera-input'
    for (const old of document.querySelectorAll('.camera-input')) old.remove()
    document.body.append(input)
    const finish = (file: File | null) => {
      input.remove()
      resolve(file)
    }
    input.onchange = () => finish(input.files?.[0] ?? null)
    input.oncancel = () => finish(null)
    input.click()
  })
}
