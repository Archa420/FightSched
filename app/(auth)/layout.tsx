import Link from "next/link";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="auth" id="main">
      <div className="auth-box">
        <Link className="wordmark" href="/">
          Cīņu kalendārs
        </Link>
        {children}
      </div>
    </main>
  );
}
