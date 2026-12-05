import Link from "next/link";

/** The prototype's notFound(): one plain line with a way home. */
export function NotFoundBody() {
  return (
    <div className="wrap">
      <p className="empty nf">
        Lapa nav atrasta.{" "}
        <Link className="nf-home" href="/">
          Uz sākumu
        </Link>
      </p>
    </div>
  );
}
