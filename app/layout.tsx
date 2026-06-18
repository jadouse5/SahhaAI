import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SahhaAI — Offline Wound Care",
  description: "Offline, private, open-source wound-care AI for disconnected healthcare zones in Morocco. By Jad Tounsi El Azzouzi.",
  manifest: "/manifest.json",
  authors: [{ name: "Jad Tounsi El Azzouzi" }],
};

export const viewport: Viewport = {
  themeColor: "#0b1020",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <script
          dangerouslySetInnerHTML={{
            // Register the offline SW only in production. In dev it cache-first
            // serves stale /_next/ chunks → ChunkLoadError, so we unregister it.
            __html: `if('serviceWorker' in navigator){
  if(${process.env.NODE_ENV === "production"}){
    window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
  } else {
    navigator.serviceWorker.getRegistrations().then(rs=>rs.forEach(r=>r.unregister()));
    if(window.caches){caches.keys().then(ks=>ks.forEach(k=>caches.delete(k)));}
  }
}`,
          }}
        />
      </body>
    </html>
  );
}
