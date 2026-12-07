/**
 * Official Meta WhatsApp Embedded Signup JS SDK Helper.
 *
 * Implements Meta's official Embedded Signup v3 popup flow:
 * 1. Dynamically loads `https://connect.facebook.net/en_US/sdk.js`.
 * 2. Initializes `FB.init({ appId, autoLogAppEvents: true, xfbml: true, version })`.
 * 3. Listens strictly to Meta's `WA_EMBEDDED_SIGNUP` postMessage events from
 *    `https://www.facebook.com` / `https://web.facebook.com` to receive `waba_id`
 *    and `phone_number_id`.
 * 4. Invokes `FB.login` with `config_id`, `response_type: "code"`,
 *    `override_default_response_type: true`, and `sessionInfoVersion: "3"`.
 * 5. Returns ONLY `{ code, wabaId, phoneNumberId }` so the backend exchanges
 *    the code securely using `WHATSAPP_APP_SECRET` (no token ever touches the browser).
 */

interface FacebookLoginResponse {
  authResponse?: {
    code?: string;
  } | null;
  status?: string;
}

interface FacebookSDK {
  init: (params: {
    appId: string;
    autoLogAppEvents?: boolean;
    xfbml?: boolean;
    version: string;
  }) => void;
  login: (
    callback: (response: FacebookLoginResponse) => void,
    options: Record<string, unknown>,
  ) => void;
}

declare global {
  interface Window {
    FB?: FacebookSDK;
    fbAsyncInit?: () => void;
  }
}

export interface MetaEmbeddedSignupResult {
  code: string;
  wabaId: string;
  phoneNumberId: string;
}

const META_SDK_URL = "https://connect.facebook.net/en_US/sdk.js";
const ALLOWED_META_ORIGINS = new Set([
  "https://www.facebook.com",
  "https://web.facebook.com",
]);

let sdkLoadPromise: Promise<FacebookSDK> | null = null;
let initializedSdkKey: string | null = null;

function ensureFacebookSdkInitialized(
  fb: FacebookSDK,
  appId: string,
  version: string,
): FacebookSDK {
  const key = `${appId}:${version}`;
  if (initializedSdkKey !== key) {
    fb.init({
      appId,
      autoLogAppEvents: true,
      xfbml: true,
      version,
    });
    initializedSdkKey = key;
  }
  return fb;
}

export function loadFacebookSdk(
  appId: string,
  version: string,
): Promise<FacebookSDK> {
  if (typeof window === "undefined") {
    return Promise.reject(
      new Error("Meta Embedded Signup can only run in a browser environment"),
    );
  }
  const cleanAppId = appId.trim();
  const cleanVersion = version.trim() || "v21.0";

  if (window.FB) {
    return Promise.resolve(
      ensureFacebookSdkInitialized(window.FB, cleanAppId, cleanVersion),
    );
  }
  if (sdkLoadPromise) {
    return sdkLoadPromise.then((fb) =>
      ensureFacebookSdkInitialized(fb, cleanAppId, cleanVersion),
    );
  }

  sdkLoadPromise = new Promise<FacebookSDK>((resolve, reject) => {
    window.fbAsyncInit = () => {
      if (!window.FB) {
        sdkLoadPromise = null;
        reject(new Error("Meta JavaScript SDK loaded without FB object"));
        return;
      }
      resolve(
        ensureFacebookSdkInitialized(window.FB, cleanAppId, cleanVersion),
      );
    };

    const existing = document.getElementById("facebook-jssdk");
    if (existing) {
      existing.remove();
    }
    const script = document.createElement("script");
    script.id = "facebook-jssdk";
    script.src = META_SDK_URL;
    script.async = true;
    script.defer = true;
    script.crossOrigin = "anonymous";
    script.onerror = () => {
      sdkLoadPromise = null;
      initializedSdkKey = null;
      reject(
        new Error(
          "Could not load Meta JavaScript SDK. Check network connectivity or popup/tracker blockers.",
        ),
      );
    };
    document.head.appendChild(script);
  });

  return sdkLoadPromise;
}

export async function launchMetaEmbeddedSignup({
  appId,
  configId,
  graphApiVersion = "v21.0",
  featureType,
}: {
  appId: string;
  configId: string;
  graphApiVersion?: string;
  featureType?: string;
}): Promise<MetaEmbeddedSignupResult> {
  const cleanAppId = appId.trim();
  const cleanConfigId = configId.trim();
  const cleanVersion = graphApiVersion.trim() || "v21.0";

  if (!cleanAppId || !cleanConfigId) {
    throw new Error(
      "Meta Embedded Signup is not yet configured by the platform administrator (missing App ID or Configuration ID).",
    );
  }

  const fb = await loadFacebookSdk(cleanAppId, cleanVersion);

  return new Promise<MetaEmbeddedSignupResult>((resolve, reject) => {
    let capturedWabaId = "";
    let capturedPhoneNumberId = "";
    let settled = false;

    const cleanup = () => {
      window.removeEventListener("message", handleSessionInfoMessage);
    };

    const handleSessionInfoMessage = (event: MessageEvent) => {
      if (!ALLOWED_META_ORIGINS.has(event.origin)) return;
      try {
        const data =
          typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data?.type !== "WA_EMBEDDED_SIGNUP") return;

        if (
          data.event === "FINISH" ||
          data.event === "FINISH_ONLY_WABA" ||
          data.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING"
        ) {
          capturedPhoneNumberId = String(
            data.data?.phone_number_id ?? capturedPhoneNumberId,
          ).trim();
          capturedWabaId = String(
            data.data?.waba_id ?? capturedWabaId,
          ).trim();
        } else if (data.event === "CANCEL") {
          if (!settled) {
            settled = true;
            cleanup();
            reject(
              new Error(
                `Embedded Signup was cancelled at step: ${data.data?.current_step || "unknown"}`,
              ),
            );
          }
        } else if (data.event === "ERROR") {
          if (!settled) {
            settled = true;
            cleanup();
            reject(
              new Error(
                data.data?.error_message ||
                  "Meta Embedded Signup reported an error",
              ),
            );
          }
        }
      } catch {
        /* ignore non-JSON Meta messages */
      }
    };

    window.addEventListener("message", handleSessionInfoMessage);

    const extras: Record<string, unknown> = {
      setup: {},
      sessionInfoVersion: "3",
    };
    const cleanFeatureType = featureType?.trim();
    if (cleanFeatureType) {
      extras.featureType = cleanFeatureType;
    }

    try {
      fb.login(
        (response) => {
          if (settled) return;
          settled = true;
          // Give postMessage a tiny tick if it arrives right beside the callback
          window.setTimeout(() => {
            cleanup();
            const rawCode = response?.authResponse?.code;
            const code = typeof rawCode === "string" ? rawCode.trim() : "";
            if (!code) {
              reject(
                new Error(
                  "Meta authorization was cancelled or did not return an authorization code.",
                ),
              );
              return;
            }
            resolve({
              code,
              wabaId: capturedWabaId,
              phoneNumberId: capturedPhoneNumberId,
            });
          }, 150);
        },
        {
          config_id: cleanConfigId,
          response_type: "code",
          override_default_response_type: true,
          extras,
        },
      );
    } catch (err) {
      if (!settled) {
        settled = true;
        cleanup();
        reject(
          err instanceof Error
            ? err
            : new Error("Failed to launch Meta Embedded Signup popup"),
        );
      }
    }
  });
}
