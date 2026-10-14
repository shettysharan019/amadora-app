import type { Metadata, Viewport } from "next";
import { ServiceWorker } from "@/components/pwa/service-worker";
// Self-hosted, so they work offline: Inter for the UI, Outfit for the "amadora" wordmark only.
import "@fontsource-variable/inter";
import "@fontsource-variable/outfit";
import "./globals.css";

export const metadata: Metadata = {
  title: "Amadora",
  description: "Daily home workouts that grow with you.",
  applicationName: "Amadora",
  appleWebApp: { capable: true, title: "Amadora", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7fa" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0f" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
