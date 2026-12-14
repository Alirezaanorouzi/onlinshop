import Link from "next/link";
import { StoreBrandLogo } from "@/components/StoreBrandLogo";
import { site } from "@/lib/site";

const logoHeader =
  "max-h-11 w-auto shrink-0 object-contain object-center sm:max-h-12";
const logoFooter =
  "max-h-[4.5rem] w-auto shrink-0 object-contain object-center sm:max-h-20";

type Props = {
  href?: string;
  variant?: "header" | "footer";
  showName?: boolean;
  priority?: boolean;
  prefetch?: boolean;
  className?: string;
};

export function StoreBrandLink({
  href = "/",
  variant = "header",
  showName = false,
  priority,
  prefetch,
  className,
}: Props) {
  const logoClass = variant === "footer" ? logoFooter : logoHeader;
  const linkClass =
    className ??
    (variant === "footer"
      ? "inline-flex max-w-full items-center gap-3 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      : "flex min-w-0 max-w-[9.5rem] shrink-0 items-center gap-2.5 rounded-sm sm:max-w-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold");

  return (
    <Link
      href={href}
      className={linkClass}
      aria-label={site.name}
      prefetch={prefetch}
    >
      <StoreBrandLogo className={logoClass} priority={priority} sizes="96px" />
      {showName ? (
        <span
          className={
            variant === "footer"
              ? "text-lg font-semibold tracking-tight text-cream"
              : "hidden truncate text-base font-semibold text-cream md:inline lg:text-lg"
          }
        >
          {site.name}
        </span>
      ) : (
        <span className="sr-only">{site.name}</span>
      )}
    </Link>
  );
}