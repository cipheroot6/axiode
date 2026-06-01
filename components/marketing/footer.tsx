import Link from "next/link";
import Image from "next/image";
import logoIcon from "@/app/icon.png";

const links = {
  Product: [
    { label: "How it works", href: "/#how-it-works" },
    { label: "Features", href: "/#features" },
    { label: "Demo", href: "/demo" },
    { label: "Pricing", href: "/pricing" },
    { label: "Dashboard", href: "/login" },
  ],
  Resources: [
    {
      label: "Industry Research",
      href: "https://medium.com/@cipheroot00/why-a-third-of-your-billable-hours-never-get-invoiced-3ea9305de191",
      external: true,
    },
    { label: "FAQ", href: "#faq" },
  ],
  Company: [
    { label: "Sign up", href: "/signup" },
    { label: "Log in", href: "/login" },
  ],
};

export function Footer() {
  return (
    <footer className="border-t border-white/[0.04] px-6 py-16">
      <div className="mx-auto max-w-5xl">
        <div className="mb-12 grid grid-cols-2 gap-8 sm:grid-cols-2 lg:grid-cols-4 sm:gap-10">
          {/* Brand */}
          <div className="col-span-2 lg:col-span-1">
            <Link
              href="/"
              className="mb-4 flex items-center gap-2 text-base font-bold text-white"
            >
              <Image
                src={logoIcon}
                alt="Axiode logo"
                width={24}
                height={24}
                className="rounded-md object-contain"
              />
              Axiode
            </Link>
            <p className="text-sm leading-relaxed text-white/30">
              IDE-native billable time capture for web development agencies.
              Capture the 33% before anyone has to remember it.
            </p>
          </div>

          {/* Link groups */}
          {Object.entries(links).map(([group, items]) => (
            <div key={group}>
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.15em] text-white/20">
                {group}
              </p>
              <ul className="space-y-3">
                {items.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      prefetch={item.href.startsWith("#") || ("external" in item && item.external) ? undefined : false}
                      target={"external" in item && item.external ? "_blank" : undefined}
                      rel={"external" in item && item.external ? "noopener noreferrer" : undefined}
                      className="text-sm text-white/40 transition-colors hover:text-white"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col items-center justify-between gap-4 border-t border-white/[0.04] pt-8 sm:flex-row">
          <p className="text-center text-xs text-white/20 sm:text-left">
            © {new Date().getFullYear()} Axiode. All rights reserved.
          </p>
          <p className="text-center text-xs text-white/15 sm:text-right">
            Built for agencies that value what they build.
          </p>
        </div>
      </div>
    </footer>
  );
}
