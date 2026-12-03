"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type WidgetOptions = {
  sitekey: string;
  action: string;
  appearance: "interaction-only";
  language: string;
  callback: () => void;
  "error-callback": (code: string) => void;
  "expired-callback": () => void;
  "timeout-callback": () => void;
};

type TurnstileAPI = {
  render: (container: HTMLElement, options: WidgetOptions) => string;
  remove: (id: string) => void;
};

declare global {
  interface Window { turnstile?: TurnstileAPI }
}

export default function Turnstile({ onVerified }: { onVerified: (verified: boolean) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  useEffect(() => {
    if (!ready || !sitekey || !container.current || !window.turnstile) return;
    const api = window.turnstile;
    const id = api.render(container.current, {
      sitekey,
      action: "contact",
      appearance: "interaction-only",
      language: "pt",
      callback: () => { setError(false); onVerified(true); },
      "error-callback": (code) => {
        console.warn("[contact-turnstile]", { code });
        setError(true);
        onVerified(false);
      },
      "timeout-callback": () => { setError(true); onVerified(false); },
      "expired-callback": () => { setError(true); onVerified(false); },
    });
    return () => api.remove(id);
  }, [ready, sitekey, onVerified]);

  return (
    <div className="mt-4">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setReady(true)}
        onError={() => { setError(true); onVerified(false); }}
      />
      <div ref={container} />
      {(!sitekey || error) && <p role="alert" className="text-red-600">A verificação de segurança está indisponível. Tente novamente ou recarregue a página.</p>}
    </div>
  );
}
