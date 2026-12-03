import type { Metadata, Viewport } from "next";
import { Zalando_Sans, Zalando_Sans_Expanded } from "next/font/google";
import "./globals.css";

const display = Zalando_Sans_Expanded({ variable: "--font-display", subsets: ["latin"], weight: "variable" });
const text = Zalando_Sans({ variable: "--font-text", subsets: ["latin"], weight: "variable" });

const title = "Mechron: a humanoid that learns by hand";
const description = "T-799 is a humanoid for physical work. People teach it, then it takes over.";
export const metadata: Metadata = {
  metadataBase: new URL("https://mechron.ai"),
  title, description,
  openGraph: { title, description, type: "website", siteName: "Mechron" },
  twitter: { card: "summary_large_image", title, description },
};
export const viewport: Viewport = { themeColor: "#000000" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`}>
      {/* browser extensions add attributes to body before hydration */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
