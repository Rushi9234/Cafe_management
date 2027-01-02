import Image from 'next/image';

export interface SpinningDiscProps {
  src: string;
  alt: string;
}

export function SpinningDisc({ src, alt }: SpinningDiscProps) {
  return (
    <div className="relative z-10 mx-auto aspect-square w-[min(84%,330px)] md:ml-auto md:mr-0 md:w-[460px]">
      <div
        aria-hidden="true"
        className="hero-glow pointer-events-none absolute -inset-4 rounded-full bg-[radial-gradient(circle,var(--acc)_0%,transparent_68%)] opacity-45 blur-2xl"
      />
      <Image
        src={src}
        alt={alt}
        width={500}
        height={500}
        priority
        sizes="(min-width: 768px) 460px, 330px"
        className="relative h-full w-full rounded-full object-cover drop-shadow-[0_24px_30px_rgba(0,0,0,0.58)] transition-transform duration-300 hover:scale-[1.03] will-change-transform"
        style={{ transform: 'rotate(var(--rot, 0deg))' }}
      />
    </div>
  );
}
