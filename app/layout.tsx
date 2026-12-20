import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Syne, Work_Sans } from "next/font/google";
import "./globals.css";

const display = Plus_Jakarta_Sans({ variable: "--font-headline", subsets: ["latin"] }); // headline, job title
const body = Work_Sans({ variable: "--font-text", subsets: ["latin"] }); // body text and small labels
const brand = Syne({ variable: "--font-wordmark", subsets: ["latin"], weight: "700" }); // only the "JobDecoder" name

export const metadata: Metadata = {
  title: "JobDecoder",
  description: "Paste a job posting and get the facts: role, pay, experience, skills and red flags.",
};

// Sets the theme before the first paint (no flash): the visitor's saved choice,
// otherwise light. See node_modules/next/dist/docs, "Preventing Flash".
const themeScript = `(function(){try{var t=localStorage.getItem("theme");if(t!=="dark")t="light";document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${display.variable} ${body.variable} ${brand.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
