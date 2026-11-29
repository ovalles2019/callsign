"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useLab } from "@/components/lab-context";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Bench" },
  { href: "/tools", label: "Tools" },
  { href: "/call", label: "Call" },
  { href: "/scenarios", label: "Scenarios" },
  { href: "/audit", label: "Audit" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { session, error } = useLab();
  const posture = session?.posture ?? "hardened";

  return (
    <div className="min-h-full">
      <header className="border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/" className="font-heading text-3xl leading-none tracking-tight">
              Callsign
            </Link>
            <div className="flex items-center gap-2">
              {session ? <Badge variant="outline">{postureLabel(posture)}</Badge> : null}
              {session?.policy.authRequired ? <Badge variant="secondary">Bearer required</Badge> : null}
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto pb-1 text-sm">
            {LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "rounded-md px-3 py-1.5 whitespace-nowrap text-muted-foreground hover:bg-muted hover:text-foreground",
                    active && "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      {error ? (
        <div className="border-b border-destructive/30 bg-destructive/10">
          <p className="mx-auto w-full max-w-6xl px-4 py-2 text-sm text-destructive sm:px-6">{error}</p>
        </div>
      ) : null}
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}

function postureLabel(posture: "hardened" | "open" | "custom"): string {
  if (posture === "open") return "Open posture";
  if (posture === "custom") return "Custom posture";
  return "Hardened posture";
}
