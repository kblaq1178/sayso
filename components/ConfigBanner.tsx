import { getIntegrationStatus } from "@/lib/config";

export function ConfigBanner() {
  const status = getIntegrationStatus();
  const missing = [
    !status.vidaio ? "Vidaio SN85" : null,
    !status.kitani ? "Kitani SN132" : null,
    !status.hippius ? "Hippius SN75" : null,
  ].filter(Boolean);
  if (!missing.length) return null;
  return (
    <div className="banner">
      Not configured: {missing.join(", ")}. Those checks will be marked UNVERIFIED. Add the keys in
      .env or App Secrets. Sayso will not invent a pass.
    </div>
  );
}
