import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** black: ink fill, white text · outline: 2px ink border · gold: the one main action on a screen.
 *  On dark surfaces "outline" turns white. */
export type Variant = "black" | "outline" | "gold";

export function ButtonLink({
  variant = "black",
  className = "",
  children,
  ...rest
}: ComponentProps<typeof Link> & { variant?: Variant; children: ReactNode }) {
  return (
    <Link className={`btn btn-${variant} ${className}`} {...rest}>
      {children}
    </Link>
  );
}

export function Button({
  variant = "black",
  className = "",
  ...rest
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button type="button" className={`btn btn-${variant} ${className}`} {...rest} />;
}
