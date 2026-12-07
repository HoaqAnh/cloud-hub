import { useEffect, useState } from 'react'
import type { FileItem } from '@cloudhub/contracts'
import { explorerApi } from '../api/explorer-api'
import { getLoadedThumbnail, type LoadedThumbnail } from './use-thumbnail'

export interface PreviewTarget {
  accountId: string
  file: FileItem
  kind: 'pdf' | 'image'
  thumbnail?: LoadedThumbnail
}

export function useFilePreview() {
  const [target, setTarget] = useState<PreviewTarget | null>(null)
  function open(file: FileItem, accountId: string) {
    let kind = file.iconKind
    if (!kind && file.mimeType === 'application/pdf') kind = 'pdf'
    if (!kind && file.mimeType?.startsWith('image/')) kind = 'image'
    if (!kind && (!file.mimeType || file.mimeType === 'application/octet-stream')) {
      if (/\.pdf$/i.test(file.name)) kind = 'pdf'
      if (/\.(avif|bmp|gif|ico|jpe?g|png|svg|webp)$/i.test(file.name)) kind = 'image'
    }
    if (!kind) return false
    setTarget({ accountId, file, kind, thumbnail: getLoadedThumbnail(accountId, file.id) })
    return true
  }

  return {
    target,
    open,
    onOpenChange: (show: boolean) => {
      if (!show) setTarget(null)
    },
  }
}

export function usePreviewContent(target: PreviewTarget) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl: string | undefined
    const { file, accountId, kind } = target
    async function load() {
      try {
        if (kind === 'pdf') {
          const pdf = await explorerApi.previewPdf(accountId, file.id, controller.signal)
          if (controller.signal.aborted) return
          objectUrl = URL.createObjectURL(pdf)
          setUrl(objectUrl)
        } else {
          const stream = await explorerApi.startFileStream(accountId, file.id, true)
          if (!controller.signal.aborted) setUrl(stream.url)
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      }
    }
    void load()
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [target])

  const ratio = target.kind === 'image' && target.thumbnail?.aspectRatio
  const frameStyle = ratio
    ? { width: `min(100cqw, ${100 * ratio}cqh)`, height: 'auto', aspectRatio: ratio }
    : undefined

  return {
    url,
    failed,
    frameStyle,
    placeholder: failed || ready ? undefined : target.thumbnail?.url,
    onLoad: () => setReady(true),
    onError: () => setFailed(true),
  }
}
