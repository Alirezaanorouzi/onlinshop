import Image from "next/image";
import Link from "next/link";
import { brand } from "@/lib/brand";
import { site } from "@/lib/site";

type Props = {
  href?: string;
  priority?: boolean;
  prefetch?: boolean;
  className?: string;
};

/** Gold «قائم مقام» calligraphy — centered in the header. */
export function StoreBrandWordmark({
  href = "/",
  priority,
  prefetch,
  className = "max-h-9 w-auto max-w-[min(72vw,14rem)] shrink-0 object-contain object-center sm:max-h-10 sm:max-w-xs",
}: Props) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      aria-label={site.name}
      className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
    >
      <Image
        src={brand.wordmarkPath}
        alt={brand.wordmarkAlt}
        width={brand.wordmarkWidth}
        height={brand.wordmarkHeight}
        className={className}
        priority={priority}
        sizes="(max-width: 640px) 72vw, 320px"
      />
    </Link>
  );
}