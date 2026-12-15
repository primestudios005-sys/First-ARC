import Image from "next/image";

export function BrandLogo({ className = "", priority = false }: { className?: string; priority?: boolean }) {
  return <span className={`block ${className}`} role="img" aria-label="First Arc">
    <Image className="arc-logo-light h-auto w-full" src="/brand/first-arc-light.svg" width={1862} height={704} alt="" preload={priority} unoptimized />
    <Image className="arc-logo-dark h-auto w-full" src="/brand/first-arc-dark.svg" width={1862} height={704} alt="" preload={priority} unoptimized />
  </span>;
}
