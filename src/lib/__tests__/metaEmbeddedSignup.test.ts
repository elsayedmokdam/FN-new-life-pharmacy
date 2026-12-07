import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { launchMetaEmbeddedSignup } from "../metaEmbeddedSignup";

describe("launchMetaEmbeddedSignup", () => {
  const initMock = vi.fn();
  const loginMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    window.FB = {
      init: initMock,
      login: loginMock,
    };
  });

  afterEach(() => {
    delete window.FB;
  });

  it("initializes FB SDK once per appId/version, omits empty featureType, and returns code + Meta postMessage IDs", async () => {
    loginMock.mockImplementation((callback: (res: unknown) => void) => {
      // Untrusted origin message MUST be ignored
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://evil.example.com",
          data: JSON.stringify({
            type: "WA_EMBEDDED_SIGNUP",
            event: "FINISH",
            data: { waba_id: "evil_waba", phone_number_id: "evil_phone" },
          }),
        }),
      );
      // Official Meta origin message MUST be captured
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://www.facebook.com",
          data: JSON.stringify({
            type: "WA_EMBEDDED_SIGNUP",
            event: "FINISH",
            data: { waba_id: "waba_999", phone_number_id: "phone_888" },
          }),
        }),
      );
      callback({ authResponse: { code: "  meta_code_xyz  " }, status: "connected" });
    });

    const first = await launchMetaEmbeddedSignup({
      appId: "1000744149758632",
      configId: "1272619651993365",
      graphApiVersion: "v27.0",
    });

    expect(first).toEqual({
      code: "meta_code_xyz",
      wabaId: "waba_999",
      phoneNumberId: "phone_888",
    });
    expect(initMock).toHaveBeenCalledTimes(1);
    expect(initMock).toHaveBeenCalledWith({
      appId: "1000744149758632",
      autoLogAppEvents: true,
      xfbml: true,
      version: "v27.0",
    });

    const loginOptions = loginMock.mock.calls[0][1] as Record<string, unknown>;
    expect(loginOptions).toEqual({
      config_id: "1272619651993365",
      response_type: "code",
      override_default_response_type: true,
      extras: {
        setup: {},
        sessionInfoVersion: "3",
      },
    });
    expect("featureType" in (loginOptions.extras as Record<string, unknown>)).toBe(
      false,
    );

    // Second invocation with identical appId/version must NOT call FB.init again
    await launchMetaEmbeddedSignup({
      appId: "1000744149758632",
      configId: "1272619651993365",
      graphApiVersion: "v27.0",
    });
    expect(initMock).toHaveBeenCalledTimes(1);
  });
});
