/**
 * Photo slot: a waist-up cut-out aligned to the bottom, or one neutral flat silhouette.
 * The box keeps the same size either way, so layouts never change when photos arrive.
 * The right-hand fighter is mirrored so the two face each other. No initials.
 */
export function Silhouette() {
  return (
    <svg className="sil" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <path d="M60 14c-11.6 0-20 9-20 21.5 0 9 4.2 16.6 10.4 20.4l-.9 6.6C35 65 20.5 71 14.5 82.5 10 91 9 104 8.6 120h102.8c-.4-16-1.4-29-5.9-37.5C99.5 71 85 65 70.5 62.5l-.9-6.6C75.8 52.1 80 44.5 80 35.5 80 23 71.6 14 60 14Z" />
    </svg>
  );
}

export function Photo({
  src,
  alt = "",
  side = "l",
  tone = "light",
  className = "",
}: {
  src?: string | null;
  alt?: string;
  side?: "l" | "r";
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <span className={`photo photo-${tone} photo-${side} ${className}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" />
      ) : (
        <Silhouette />
      )}
    </span>
  );
}
