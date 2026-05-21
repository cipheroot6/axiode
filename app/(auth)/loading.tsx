export default function AuthLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-black">
      <div className="flex flex-col items-center gap-4">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <div className="h-4 w-32 animate-pulse rounded-lg bg-white/[0.05]" />
      </div>
    </div>
  )
}
