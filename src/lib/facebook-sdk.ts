export type FacebookSdkState = "idle" | "loading" | "ready" | "error";

declare global {
  interface Window {
    fbAsyncInit?: () => void;
    FB?: {
      init: (opts: {
        appId: string;
        autoLogAppEvents: boolean;
        xfbml: boolean;
        version: string;
      }) => void;
      login: (
        cb: (res: { authResponse?: { code?: string }; status?: string }) => void,
        opts: Record<string, unknown>
      ) => void;
    };
  }
}

let sdkPromise: Promise<void> | null = null;
let sdkInitialized = false;

export function loadFacebookSdk(appId: string, timeoutMs = 12000): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Facebook SDK can only be loaded in the browser."));
  }
  if (!appId) {
    return Promise.reject(
      new Error("Missing NEXT_PUBLIC_META_APP_ID. Configure it in your environment.")
    );
  }
  if (sdkInitialized && window.FB) {
    return Promise.resolve();
  }
  if (sdkPromise) {
    return sdkPromise;
  }

  sdkPromise = new Promise<void>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      sdkPromise = null;
      reject(
        new Error(
          "Facebook SDK loading timed out. Check your network or ad-blocker/browser extensions."
        )
      );
    }, timeoutMs);

    const finishSuccess = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      sdkInitialized = true;
      resolve();
    };

    const finishError = (msg: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      sdkPromise = null;
      reject(new Error(msg));
    };

    window.fbAsyncInit = () => {
      try {
        if (!window.FB) {
          finishError("Facebook SDK loaded but window.FB is unavailable.");
          return;
        }
        window.FB.init({
          appId,
          autoLogAppEvents: true,
          xfbml: true,
          version: "v22.0",
        });
        finishSuccess();
      } catch (err) {
        finishError(
          `FB.init failed: ${err instanceof Error ? err.message : "Unknown error"}`
        );
      }
    };

    if (window.FB && !sdkInitialized) {
      window.fbAsyncInit();
      return;
    }

    const existingScript = document.getElementById("facebook-jssdk") as HTMLScriptElement | null;
    if (existingScript) {
      return;
    }

    const script = document.createElement("script");
    script.id = "facebook-jssdk";
    script.src = "https://connect.facebook.net/en_US/sdk.js";
    script.async = true;
    script.defer = true;
    script.crossOrigin = "anonymous";
    script.onerror = () => {
      finishError(
        "Facebook SDK script was blocked or failed to load. Check CSP, ad-blockers, or network."
      );
    };
    document.head.appendChild(script);
  });

  return sdkPromise;
}
