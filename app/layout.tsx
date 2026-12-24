import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";

// Coral theme fonts: General Sans (Fontshare, free for commercial use) for everything,
// Geist Mono only for figures in a column.
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "JobDecoder",
  description: "Paste a job posting and get the facts: role, pay, experience, skills and red flags.",
};

// Applies the saved mode before the first paint, so the page never flashes the wrong one.
// data-pref = the visitor's choice (light, dark or system); data-mode="dark" = what is showing.
// "system" follows the device's setting. No saved choice means light.
const modeScript = `(function(){try{var p=localStorage.getItem("mode");if(p!=="dark"&&p!=="system")p="light";var e=document.documentElement;e.dataset.pref=p;if(p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))e.dataset.mode="dark"}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${mono.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: modeScript }} />
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="" />
        <link href="https://api.fontshare.com/v2/css?f[]=general-sans@400,500,600&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
