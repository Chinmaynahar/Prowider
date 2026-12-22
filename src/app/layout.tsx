import "./globals.css";
import Link from "next/link";

export const metadata = { title: "Prowider" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav className="flex flex-wrap gap-6 border-b bg-white px-6 py-4">
          <strong>Prowider</strong>
          <Link href="/request-service">Request a service</Link>
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/test-tools">Test tools</Link>
        </nav>
        <main className="mx-auto max-w-6xl p-6">{children}</main>
      </body>
    </html>
  );
}
