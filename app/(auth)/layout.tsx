export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-black relative overflow-hidden dark font-sans selection:bg-primary/30">
      <div className="relative z-10 w-full flex items-center justify-center p-6 md:p-12">
        {children}
      </div>
    </div>
  )
}
