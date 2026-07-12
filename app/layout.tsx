import type { Metadata } from "next";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://word-planet-six.renren49.chatgpt.site";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "单词星球｜沪教牛津六上英语闯关游戏",
  description: "把六年级上册 93 个英语单词变成闪电选义、听音辨词和拼写挑战，自动收集错词并支持反复复习。",
  icons: { icon: "/og.png" },
  openGraph: {
    title: "单词星球｜六上英语闯关游戏",
    description: "93 个单词 · 3 种玩法 · 自动错词复习",
    type: "website",
    locale: "zh_CN",
    images: [{ url: "/og.png", width: 1536, height: 1024, alt: "单词星球六上英语闯关游戏" }],
  },
  twitter: { card: "summary_large_image", title: "单词星球", description: "六上英语 93 词闯关", images: ["/og.png"] },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
