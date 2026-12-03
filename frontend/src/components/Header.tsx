"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gauge, LogIn, Moon, Shield, User, Zap, type LucideIcon } from "lucide-react";
import AmbientStatus from "./AmbientStatus";
import BrandLogo from "./BrandLogo";
import { useComfortState } from "./ComfortProvider";
import styles from "./Header.module.css";

type NavItem = {
  href: string;
  label: string;
  Icon: LucideIcon;
};

const BASE_NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Dashboard", Icon: Gauge },
  { href: "/jadwal", label: "Sleep", Icon: Moon },
  { href: "/penghematan", label: "Savings", Icon: Zap },
];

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

  const navItems: NavItem[] = [
    ...BASE_NAV_ITEMS,
    ...(isAdmin ? [{ href: "/admin", label: "Admin", Icon: Shield }] : []),
    auth.status === "authenticated"
      ? { href: "/akun", label: "Account", Icon: User }
      : { href: "/login", label: "Sign In", Icon: LogIn },
  ];

  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <BrandLogo className={styles.brandSlot} />

        <nav aria-label="Primary navigation" className={styles.nav}>
          <ul className={styles.navList}>
            {navItems.map(({ href, label, Icon }) => {
              const active = isActive(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    className={styles.navLink}
                    aria-current={active ? "page" : undefined}
                    data-active={active ? "" : undefined}
                  >
                    <Icon
                      className={styles.navIcon}
                      size={20}
                      strokeWidth={active ? 2.2 : 1.75}
                      aria-hidden="true"
                    />
                    <span className={styles.navLabel}>{label}</span>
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
