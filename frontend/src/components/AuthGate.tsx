"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useComfortState } from "./ComfortProvider";
import styles from "./AuthGate.module.css";

function isLoginPath(pathname: string): boolean {
  return (pathname.replace(/\/+$/, "") || "/") === "/login";
}

export default function AuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { auth } = useComfortState();

  const onLogin = isLoginPath(pathname);

  useEffect(() => {
    if (onLogin || !auth.ready) return;
    if (auth.status !== "authenticated") {
      const target = pathname && pathname !== "/" ? `/login?next=${encodeURIComponent(pathname)}` : "/login";
      router.replace(target);
    }
  }, [onLogin, auth.ready, auth.status, pathname, router]);

  if (onLogin) {
    return <>{children}</>;
  }

  if (!auth.ready || auth.status !== "authenticated") {
    return (
      <div className={styles.gateShell} role="status" aria-live="polite">
        <p className={styles.gateText}>
          {auth.ready ? "Mengalihkan ke halaman masuk..." : "Memeriksa sesi akun..."}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
