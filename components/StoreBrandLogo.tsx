import Image from "next/image";
import { brand } from "@/lib/brand";

type Props = {
  className?: string;
  /** Show on first paint (e.g. header). */
  priority?: boolean;
};

export function StoreBrandLogo({ className = "h-10 w-auto", priority }: Props) {
  return (
    <Image
      src={brand.logoPath}
      alt={brand.logoAlt}
      width={brand.logoWidth}
      height={brand.logoHeight}
      className={className}
      priority={priority}
      sizes="120px"
    />
  );
}