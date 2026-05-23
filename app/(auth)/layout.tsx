import Link from "next/link"
import Image from "next/image"
import logoIcon from "@/app/icon.png"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-black relative overflow-hidden dark font-sans selection:bg-primary/30">
      {/* Top Left Brand Logo */}
      <div className="absolute top-6 left-6 z-50">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-white hover:opacity-90 transition-opacity">
          <Image
            src={logoIcon}
            alt="Axiode logo"
            width={28}
            height={28}
            className="rounded-md object-contain"
          />
          <span className="text-sm font-semibold tracking-wide">Axiode</span>
        </Link>
      </div>

      <div className="relative z-10 w-full flex items-center justify-center p-6 md:p-12">
        {children}
      </div>
    </div>
  )
}
