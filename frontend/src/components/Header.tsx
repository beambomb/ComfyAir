"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import AmbientStatus from "./AmbientStatus";
import BrandLogo from "./BrandLogo";
import { useComfortState } from "./ComfortProvider";
import styles from "./Header.module.css";

const BASE_NAV_ITEMS = [
  { href: "/", label: "Dasbor" },
  { href: "/jadwal", label: "Jadwal" },
  { href: "/penghematan", label: "Penghematan" },
] as const;

function isActive(pathname: string, href: string): boolean {
  const current = pathname.replace(/\/+$/, "") || "/";
  const target = href.replace(/\/+$/, "") || "/";
  return current === target;
}

export default function Header() {
  const pathname = usePathname();
  const { auth } = useComfortState();

  if (isActive(pathname, "/login")) {
    return null;
  }

  const isAdmin = auth.status === "authenticated" && auth.user?.role === "admin";

  const navItems = [
    ...BASE_NAV_ITEMS,
    ...(isAdmin ? [{ href: "/admin", label: "Admin" } as const] : []),
    auth.status === "authenticated"
      ? { href: "/akun", label: "Akun" }
      : { href: "/login", label: "Masuk" },
  ];

  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <BrandLogo className={styles.brandSlot} />

        <nav aria-label="Navigasi utama" className={styles.nav}>
          <ul className={styles.navList}>
            {navItems.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={styles.navLink}
                    aria-current={active ? "page" : undefined}
                    data-active={active ? "" : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <AmbientStatus className={styles.metaSlot} />
      </div>
    </header>
  );
}
