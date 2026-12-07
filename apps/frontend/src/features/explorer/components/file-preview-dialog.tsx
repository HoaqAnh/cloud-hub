import { AppWindow, Maximize, Minimize, SquareX } from 'lucide-react'
import { Button, Dialog, DialogClose, DialogContent, DialogTitle } from '@cloudhub/ui'
import type { Translate } from '@cloudhub/i18n'
import { usePreviewContent, type PreviewTarget } from '../hooks/use-file-preview'
import { usePreviewDisplay } from '../hooks/use-preview-display'

export function FilePreviewDialog({
  target,
  t,
  onOpenChange,
}: {
  target: PreviewTarget
  t: Translate
  onOpenChange: (open: boolean) => void
}) {
  const display = usePreviewDisplay(onOpenChange)
  const preview = usePreviewContent(target)
  return (
    <>
      <div ref={display.setHost} className="preview-host contents" />
      <Dialog open={!!display.host} onOpenChange={onOpenChange}>
        <DialogContent
          ref={display.dialog}
          portalContainer={display.host}
          showCloseButton={false}
          onOpenAutoFocus={display.focusPreview}
          onKeyDown={display.onKeyDown}
          aria-describedby={undefined}
          data-expanded={display.fullWindow}
          className="preview-window fixed inset-0 m-auto flex max-w-none translate-x-0 translate-y-0 flex-col sm:max-w-none data-[state=open]:animate-none"
        >
          <div className="flex items-center" onMouseDown={display.onToolbarMouseDown}>
            <DialogTitle className="min-w-0 flex-1 truncate">{target.file.name}</DialogTitle>
            <Button
              variant="ghost"
              size="sm"
              title={`${t(display.fullWindow ? 'restoreWindow' : 'fullWindow')} (W)`}
              aria-keyshortcuts="W"
              aria-label={t(display.fullWindow ? 'restoreWindow' : 'fullWindow')}
              disabled={display.fullscreen}
              onClick={display.toggleFullWindow}
              className="px-1.5!"
            >
              <AppWindow />
              <kbd className="rounded border border-border bg-muted px-1.5 font-mono text-xs text-muted-foreground">
                W
              </kbd>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              title={`${t(display.fullscreen ? 'exitFullscreen' : 'enterFullscreen')} (F)`}
              aria-keyshortcuts="F"
              aria-label={t(display.fullscreen ? 'exitFullscreen' : 'enterFullscreen')}
              disabled={!display.fullscreenAvailable}
              onClick={display.toggleFullscreen}
              className="px-1.5!"
            >
              {display.fullscreen ? <Minimize /> : <Maximize />}
              <kbd className="rounded border border-border bg-muted px-1.5 font-mono text-xs text-muted-foreground">
                F
              </kbd>
            </Button>
            <DialogClose asChild className="gap-1.5!">
              <Button
                variant="ghost"
                size="sm"
                title={t('close')}
                aria-label={t('close')}
                aria-keyshortcuts="Escape"
                className="px-1.5!"
              >
                <SquareX />
                <kbd className="rounded border border-border bg-muted px-1.5 font-mono text-xs text-muted-foreground">
                  Esc
                </kbd>
              </Button>
            </DialogClose>
          </div>
          {display.displayError && <p role="alert">{t('fullscreenFailed')}</p>}
          <div className="grid min-h-0 flex-1 place-items-center overflow-hidden rounded-md bg-muted @container-size">
            <div
              className="relative grid size-full min-h-0 place-items-center overflow-hidden"
              style={preview.frameStyle}
            >
              {preview.failed ? (
                <p role="alert">{t('fileOpenFailed')}</p>
              ) : !preview.url ? (
                !preview.placeholder && <p role="status">{t('loading')}</p>
              ) : target.kind === 'pdf' ? (
                <iframe
                  title={target.file.name}
                  src={`${preview.url}#toolbar=0`}
                  onLoad={preview.onLoad}
                  className="size-full"
                />
              ) : (
                <img
                  src={preview.url}
                  alt={target.file.name}
                  className={
                    preview.frameStyle
                      ? 'absolute inset-0 size-full object-cover'
                      : 'absolute inset-0 size-full object-contain'
                  }
                  onError={preview.onError}
                  onLoad={preview.onLoad}
                />
              )}
              {preview.placeholder && (
                <div className="pointer-events-none absolute inset-0 grid place-items-center bg-muted">
                  <img src={preview.placeholder} alt="" className="size-full object-contain" />
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-linear-105 from-transparent from-30% via-white/30 to-transparent to-70% motion-safe:animate-preview-shimmer motion-reduce:hidden"
                  />
                  <span
                    role="status"
                    className="absolute bottom-3 flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm text-foreground shadow-sm"
                  >
                    {t('loading')}
                  </span>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
