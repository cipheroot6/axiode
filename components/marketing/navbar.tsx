"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import Image from "next/image";
import logoIcon from "@/app/icon.png";

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 z-50 w-full transition-all duration-300 ${
        scrolled
          ? "border-b border-white/[0.06] bg-black/80 backdrop-blur-xl"
          : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-bold tracking-tight text-white"
        >
          <Image
            src={logoIcon}
            alt="Axiode logo"
            width={28}
            height={28}
            className="rounded-md object-contain"
            priority
          />
          Axiode
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {[
            { label: "Problem", href: "/#problem" },
            { label: "How it works", href: "/#how-it-works" },
            { label: "Features", href: "/#features" },
            { label: "Demo", href: "/demo" },
            { label: "Pricing", href: "/pricing" },
            { label: "FAQ", href: "/#faq" },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-white/50 transition-colors hover:text-white"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-4">
          <Link
            href="/login"
            prefetch={false}
            className="text-sm text-white/50 transition-colors hover:text-white"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            prefetch={false}
            className="inline-flex h-9 items-center rounded-lg bg-white px-5 text-sm font-semibold text-black transition-all hover:bg-white/90"
          >
            Start free trial
          </Link>
        </div>
      </div>
    </header>
  );
}
