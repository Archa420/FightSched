import { notFound } from "next/navigation";

/** Any path the site doesn't have lands here, so the 404 page keeps the top bar and footer. */
export default function Missing() {
  notFound();
}
