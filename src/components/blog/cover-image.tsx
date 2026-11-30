import Image from "next/image";

/**
 * Shows a cover image whole (never cropped), over a blurred copy of itself that fills the frame.
 * Cover images on this site often have titles baked into them, so cropping them would cut words off.
 */
export function CoverImage({ src, alt = "", sizes, priority = false, zoom = true }: { src: string; alt?: string; sizes: string; priority?: boolean; zoom?: boolean }) {
  return (
    <>
      <Image src={src} alt="" aria-hidden fill sizes="64px" className="scale-125 object-cover opacity-70 blur-2xl" />
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        className={`object-contain drop-shadow-sm ${zoom ? "transition duration-500 group-hover:scale-[1.03]" : ""}`}
      />
    </>
  );
}
