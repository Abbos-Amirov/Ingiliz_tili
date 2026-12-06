"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useT } from "@/hooks/useT";
import { AiTalkPanel } from "@/components/talk/AiTalkPanel";
import { useIsNativeApp } from "@/hooks/useIsNativeApp";

export default function AiTalkPage() {
  const { user, ready } = useAuth();
  const router = useRouter();
  const t = useT("talk");
  const isNativeApp = useIsNativeApp();

  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);

  if (!ready || !user) return null;

  return (
    <div className="flex-1 px-3 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-bold sm:text-4xl">{t.title}</h1>
        <p className="mt-1 text-foreground/60">{t.subtitle}</p>
        {isNativeApp ? (
          <AiTalkPanel className="mt-6" />
        ) : (
          <p className="mt-6 rounded-2xl border border-border bg-surface p-6 text-center text-foreground/70">{t.appOnly}</p>
        )}
      </div>
    </div>
  );
}
