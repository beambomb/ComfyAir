import Link from "next/link";
import styles from "./BrandLogo.module.css";

export default function BrandLogo({
  className,
  href = "/",
}: {
  className?: string;
  href?: string | null;
}) {
  const mergedClass = className ? `${styles.brand} ${className}` : styles.brand;
  const content = (
    <>
      <svg
        className={styles.logo}
        viewBox="0 0 32 32"
        width="24"
        height="24"
        aria-hidden="true"
        focusable="false"
      >
        <rect width="32" height="32" rx="7" fill="var(--accent)" />
        <path
          d="M17.2 11.6a6.2 6.2 0 1 0 0 8.8"
          fill="none"
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="23.5" cy="10.5" r="2.5" fill="none" stroke="#ffffff" strokeWidth="2.2" />
      </svg>
      <span>ComfyAir</span>
    </>
  );

  if (!href) {
    return <span className={mergedClass}>{content}</span>;
  }

  return (
    <Link href={href} className={mergedClass}>
      {content}
    </Link>
  );
}
