export function LoadingPage({ label }: { label: string }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f7fb]">
      <div className="flex items-center gap-3 text-sm text-slate-500">
        <span className="size-5 animate-spin rounded-full border-2 border-violet-200 border-t-violet-600" />
        {label}
      </div>
    </main>
  )
}
