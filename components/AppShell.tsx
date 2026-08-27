"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const studio = path === "/";
  const library = path.startsWith("/library");

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <header className="sticky top-0 z-20 border-b border-rule/80 bg-paper/90 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-md">
        <p className="font-display text-2xl italic text-ink">Atelier</p>
        <p className="text-sm text-ink-muted">Painter’s notebook</p>
      </header>
      <main className="flex-1 px-4 pb-28 pt-4">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg border-t border-rule bg-paper/95 px-3 pt-2 backdrop-blur-md pb-[max(0.6rem,env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-2 gap-2">
          <Tab href="/" active={studio} label="Studio" />
          <Tab href="/library" active={library} label="Color Library" />
        </div>
      </nav>
    </div>
  );
}

function Tab({
  href,
  active,
  label,
}: {
  href: string;
  active: boolean;
  label: string;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center justify-center rounded-2xl px-3 text-[15px] font-semibold ${
        active
          ? "bg-sienna text-card shadow-sm"
          : "bg-paper-2 text-ink-muted"
      }`}
    >
      {label}
    </Link>
  );
}
