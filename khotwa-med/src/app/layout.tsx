import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Khotwa Med — Study PT & Medicine from your lectures",
  description: "Upload a lecture PDF and get a study guide, AI tutor, quizzes, flashcards and exam practice. For study only — not for diagnosis.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{var t=localStorage.getItem('khotwa-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}})()` }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
