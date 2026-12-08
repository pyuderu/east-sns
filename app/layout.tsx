import "./globals.css";
import type { Metadata } from "next";
import { StoreProvider } from "@/components/Store";
import Header from "@/components/Header";

export const metadata: Metadata = { title: "east", description: "12時間で消える、静かなタイムライン" };

const themeScript = `try{var t=localStorage.getItem('east_theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        <StoreProvider>
          <div className="mx-auto min-h-screen max-w-xl px-6 pb-32">
            <Header />
            {children}
          </div>
        </StoreProvider>
      </body>
    </html>
  );
}
