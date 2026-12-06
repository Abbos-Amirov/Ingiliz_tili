"use client";

import { useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";

const noop = () => () => {};

// True only inside the installed Android/iOS app (Capacitor). False during
// SSR and in a regular browser tab, so features that need the native mic
// (AI Talk) can be hidden on the http website.
export function useIsNativeApp(): boolean {
  return useSyncExternalStore(noop, () => Capacitor.isNativePlatform(), () => false);
}
