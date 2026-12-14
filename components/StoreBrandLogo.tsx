import Image from "next/image";
import { brand } from "@/lib/brand";

type Props = {
  className?: string;
  sizes?: string;
  /** Show on first paint (e.g. header). */
  priority?: boolean;
};

export function StoreBrandLogo({
  className = "max-h-11 w-auto shrink-0 object-contain",
  sizes = "96px",
  priority,
}: Props) {
  return (
    <Image
      src={brand.logoPath}
      alt={brand.logoAlt}
      width={brand.logoWidth}
      height={brand.logoHeight}
      className={className}
      priority={priority}
      sizes={sizes}
    />
  );
}