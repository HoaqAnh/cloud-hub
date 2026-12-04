import { useEffect, useRef, useState } from 'react'
import { explorerApi } from '../api/explorer-api'

export function useThumbnail(accountId: string, fileId: string) {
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
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [accountId, fileId])

  return { element, url, onError: () => setUrl(undefined) }
}
