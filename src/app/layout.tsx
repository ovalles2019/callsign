import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";

import { LabProvider } from "@/components/lab-context";
import { Shell } from "@/components/shell";
import { TooltipProvider } from "@/components/ui/tooltip";

import "./globals.css";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans-family",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono-family",
});

const display = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  variable: "--font-display-family",
});

export const metadata: Metadata = {
  title: "Callsign",
  description: "An MCP server for exercising tool calls and the checks around them.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${mono.variable} ${display.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-background text-foreground">
        <TooltipProvider>
          <LabProvider>
            <Shell>{children}</Shell>
          </LabProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
