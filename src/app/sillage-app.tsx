"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createSupabaseBrowserClient } from "@/supabase/client";

type SillageAppProps = {
  userEmail: string | null;
};

export function SillageApp({ userEmail }: SillageAppProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="border-b border-hairline">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-5">
          <span className="font-serif text-2xl tracking-tight text-ink">
            Sillage
          </span>
          <div className="flex items-center gap-5 text-sm">
            {userEmail ? (
              <span className="hidden text-ink-muted sm:inline">
                {userEmail}
              </span>
            ) : null}
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="cursor-pointer text-ink-secondary underline-offset-4 transition-colors hover:text-ink hover:underline disabled:opacity-50"
            >
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-12">
        <h1 className="font-serif text-3xl font-normal tracking-tight text-ink">
          Your shelf
        </h1>
        <p className="mt-3 max-w-lg text-sm text-ink-secondary">
          I blind-bought two bottles that smell the same. This stops that.
        </p>
      </main>
    </div>
  );
}
