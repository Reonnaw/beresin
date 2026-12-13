import type { Metadata } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { StoreHydration } from "@/components/store-hydration";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { ThemeScript } from "@/components/theme/theme-script";
import { ScrollProgress } from "@/components/ui/scroll-progress";
import { AiAssistant } from "@/features/ai-assistant/components/ai-assistant";

import "./globals.css";

const instrumentSans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
});

// Headlines only: the optical-size axis keeps big titles tight and small ones open.
const bricolageGrotesque = Bricolage_Grotesque({
  variable: "--font-bricolage-grotesque",
  subsets: ["latin"],
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: {
    default: "Beresin",
    template: "%s · Beresin",
  },
  description:
    "Diagnostik kerusakan laptop modular dalam 3D, katalog spare part, dan booking servis.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme is only the server default: the head script corrects it before paint, hence suppressHydrationWarning.
    <html
      lang="id"
      data-theme="light"
      suppressHydrationWarning
      className={`${instrumentSans.variable} ${bricolageGrotesque.variable} font-sans h-full antialiased`}
    >
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <SiteHeader />
          {children}
          <SiteFooter />
        </ThemeProvider>
        <StoreHydration />
        <ScrollProgress />
        <AiAssistant />
      </body>
    </html>
  );
}
