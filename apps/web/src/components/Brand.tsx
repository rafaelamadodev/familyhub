export function Brand({ tone = "default" }: { tone?: "default" | "inverse" }) {
  return (
    <a className={`brand ${tone === "inverse" ? "brand-inverse" : ""}`} href="#">
      <img src="/familyhub-mark.svg" alt="" aria-hidden="true" />
      <span className="brand-wordmark">
        Family<span>Hub</span>
      </span>
    </a>
  );
}
