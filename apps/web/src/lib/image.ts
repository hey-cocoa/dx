// 前端图片压缩：手机拍照通常几 MB，上传前压到最长边 800px、JPEG 0.82，
// 一般每张 100~200KB，省 Storage 额度、加载也快。

export interface CompressedImage {
  dataUrl: string
  blob: Blob
}

export function compressImage(file: File, maxEdge = 800, quality = 0.82): Promise<CompressedImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('读取图片失败，请换一张试试'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('图片解析失败，请确认是有效的图片文件'))
      img.onload = () => {
        const scale = Math.min(1, maxEdge / Math.max(img.width, img.height))
        const w = Math.max(1, Math.round(img.width * scale))
        const h = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('当前浏览器不支持图片压缩'))
          return
        }
        // JPEG 不支持透明，先铺白底，避免 PNG 透明区域变黑
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, 0, 0, w, h)
        const dataUrl = canvas.toDataURL('image/jpeg', quality)
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('图片压缩失败'))
              return
            }
            resolve({ dataUrl, blob })
          },
          'image/jpeg',
          quality,
        )
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}
