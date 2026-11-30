type MarkProps = {
  size?: number;
  className?: string;
};

/**
 * GallaVani brand mark:
 *  - Renders the custom squircle emblem (/gallavani-icon.png) clipped to a
 *    continuous 23% corner radius matching Apple HIG & GallaVani's tactile ink surface.
 */
export function GallaVaniMark({ size = 34, className = "" }: MarkProps) {
  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 overflow-hidden rounded-[23%] bg-vast shadow-[0_1px_2px_rgba(26,26,26,0.22)] ring-1 ring-[var(--dark-15)] ${className}`}
    >
      <img
        src="/gallavani-icon.png"
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className="h-full w-full scale-[1.03] object-cover select-none"
        draggable={false}
      />
    </span>
  );
}

type LockupProps = {
  markSize?: number;
  className?: string;
};

/**
 * Tactile GallaVani lockup: squircle mark + EB Garamond wordmark with optical negative tracking.
 */
export function GallaVaniLockup({ markSize = 34, className = "" }: LockupProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <GallaVaniMark
        size={markSize}
        className="transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-active:scale-95 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
      />
      <span className="font-serif text-[1.55rem] leading-none tracking-[-0.03em] text-vast">
        Galla<em className="text-fathom">Vani</em>
      </span>
    </span>
  );
}
