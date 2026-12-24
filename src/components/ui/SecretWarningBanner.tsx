import { ShieldAlert } from "lucide-react";

export interface SecretWarningBannerProps {
  className?: string;
}

export function SecretWarningBanner({ className = "" }: SecretWarningBannerProps) {
  return (
    <div
      role="note"
      className={`flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 ${className}`.trim()}
    >
      <ShieldAlert
        className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
        aria-hidden="true"
      />
      <p className="leading-snug">
        Do not paste database passwords, API tokens, or private keys into notes or
        descriptions.
      </p>
    </div>
  );
}
