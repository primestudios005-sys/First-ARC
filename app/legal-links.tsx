import Link from "next/link";

export function LegalLinks() {
  return <>
    <Link className="arc-quiet" href="/privacy">Privacy</Link>
    <Link className="arc-quiet" href="/terms">Terms</Link>
  </>;
}
