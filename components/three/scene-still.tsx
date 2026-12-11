import Image, { type StaticImageData } from "next/image";

import { cn } from "@/lib/cn";

type SceneStillProps = {
  light: StaticImageData;
  dark: StaticImageData;
  sizes: string;
  className?: string;
};

/** Picture of a 3D scene in the current theme. Lazy, so the browser skips the one hidden by CSS. */
export function SceneStill({ light, dark, sizes, className }: SceneStillProps) {
  return (
    <div aria-hidden className={cn("pointer-events-none size-full", className)}>
      <Image src={light} alt="" sizes={sizes} className="size-full object-cover dark:hidden" />
      <Image src={dark} alt="" sizes={sizes} className="hidden size-full object-cover dark:block" />
    </div>
  );
}
