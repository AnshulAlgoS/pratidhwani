import type { PruneReceipt } from "@/lib/prune";

/** Shows the Prune receipt for one AI answer: cache, tokens, shield, and the signature you can check on Prune's verify page. */
export function ReceiptBadge({ receipt, label }: { receipt: PruneReceipt | null | undefined; label: string }) {
  if (!receipt) return <span className="chip ml-1 font-normal">{label}</span>;
  const r = receipt;
  const rows: [string, string][] = [
    ["Cache", r.cache_hit ? "hit (answered from Prune's cache)" : "miss (fresh answer)"],
    ["Tokens saved", String(r.tokens_saved ?? 0)],
    ["Prompt scanned by Prune Shield", r.shield_content_scanned ? "yes" : "no"],
    ["Personal data redacted", String(r.pii_entities_redacted ?? 0)],
    ["Feature", String(r.feature_id ?? "-")],
    ["Model", String(r.receipt_model ?? "-")],
    ["Signing key", String(r.receipt_signing_key_id ?? "-")],
    ["Request id", String(r.receipt_request_id ?? "-")],
  ];
  return (
    <details className="ml-1 inline-block align-middle font-normal">
      <summary className="chip cursor-pointer">
        {label}
        {r.cache_hit ? " · cache hit" : ""} · signed receipt
      </summary>
      <div className="card3d mt-2 max-w-md p-3 text-left text-xs">
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="font-bold">{k}</dt>
              <dd className="break-all">{v}</dd>
            </div>
          ))}
        </dl>
        {r.receipt_signature && (
          <p className="mt-2 break-all">
            <span className="font-bold">Signature (Ed25519)</span> {String(r.receipt_signature).slice(0, 40)}…{" "}
            <a href="https://withprune.com/verify" target="_blank" rel="noreferrer" className="underline">
              Verify on Prune
            </a>
          </p>
        )}
      </div>
    </details>
  );
}
