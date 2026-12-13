import "./globals.css";
export const metadata = {
  title: "Nova CRM | Sales workspace",
  description: "Manage customers, prioritize leads and plan your next follow-up.",
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
