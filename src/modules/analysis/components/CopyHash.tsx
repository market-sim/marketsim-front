import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { MONO } from "../../../shared/ui";
import { shortHash } from "../format";

/**
 * Empreinte SHA-256 raccourcie (debut…fin) avec un bouton qui copie la valeur complete. L'empreinte entiere reste
 * dans l'infobulle (title) pour qui veut la lire sans la copier.
 */
export default function CopyHash({ value, label = "empreinte" }: { value: string | null | undefined; label?: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="text-muted-foreground">—</span>;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // presse-papiers refuse (page non securisee, permission) : la valeur reste lisible dans l'infobulle
    }
  };
  return (
    <span className="inline-flex items-center gap-1.5 align-middle">
      <span title={value} style={MONO}>{shortHash(value)}</span>
      <button type="button" onClick={copy} aria-label={`Copier l'${label} complète`} title={copied ? "Copiée" : "Copier"}
        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted/60 hover:text-foreground">
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
    </span>
  );
}
