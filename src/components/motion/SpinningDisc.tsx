import Image from 'next/image';

export interface SpinningDiscProps {
  src: string;
  alt: string;
}

export function SpinningDisc({ src, alt }: SpinningDiscProps) {
  return (
    <div className="relative z-10 mx-auto aspect-square w-[min(84%,330px)] md:ml-auto md:mr-0 md:w-[460px]">
      <Image
        src={src}
        alt={alt}
        width={500}
        height={500}
        priority
        sizes="(min-width: 768px) 460px, 330px"
        className="h-full w-full rounded-full object-cover drop-shadow-[0_22px_26px_rgba(0,0,0,0.55)] will-change-transform"
        style={{ transform: 'rotate(var(--rot, 0deg))' }}
      />
    </div>
  );
}
