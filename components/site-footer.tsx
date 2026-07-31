import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <span>© 2026 Areale</span>
      <span aria-hidden="true">·</span>
      <Link href="/about">World Bank data · Natural Earth shapes</Link>
    </footer>
  );
}
