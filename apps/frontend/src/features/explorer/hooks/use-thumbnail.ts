import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { explorerApi } from '../api/explorer-api'

export interface LoadedThumbnail {
  url: string
  aspectRatio: number
}

const visibleThumbnails = new Map<string, LoadedThumbnail>()

export function getLoadedThumbnail(accountId: string, fileId: string) {
  return visibleThumbnails.get(JSON.stringify([accountId, fileId]))
}

export function useThumbnail(accountId: string, fileId: string) {
  const key = JSON.stringify([accountId, fileId])
  const element = useRef<HTMLSpanElement>(null)
  const [url, setUrl] = useState<string>()

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl: string | undefined

    function load() {
      void explorerApi
        .thumbnail(accountId, fileId, controller.signal)
        .then((blob) => {
          if (controller.signal.aborted) return
          objectUrl = URL.createObjectURL(blob)
          setUrl(objectUrl)
        })
        .catch(() => {
          // Keep the file icon when the provider cannot supply a thumbnail.
        })
    }

    let observer: IntersectionObserver | undefined
    if (typeof IntersectionObserver === 'undefined') {
      load()
    } else if (element.current) {
      observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer?.disconnect()
        load()
      })
      observer.observe(element.current)
    }

    return () => {
      observer?.disconnect()
      controller.abort()
      if (visibleThumbnails.get(key)?.url === objectUrl) visibleThumbnails.delete(key)
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [accountId, fileId, key])

  function onLoad(event: SyntheticEvent<HTMLImageElement>) {
    const { naturalWidth, naturalHeight } = event.currentTarget
    if (url && naturalWidth && naturalHeight) {
      visibleThumbnails.set(key, { url, aspectRatio: naturalWidth / naturalHeight })
    }
  }

  function onError() {
    if (visibleThumbnails.get(key)?.url === url) visibleThumbnails.delete(key)
    setUrl(undefined)
  }
  return { element, url, onError, onLoad }
}
