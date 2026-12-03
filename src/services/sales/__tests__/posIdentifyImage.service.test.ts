import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => ({ value: "en" }),
  }),
  headers: async () => new Headers(),
}));

vi.mock("../../utils/helpers/getMyToken", () => ({
  getAccessToken: async () => "test-jwt-token",
}));

import { posIdentifyImageService } from "../posIdentifyImage.service";
import { httpClient } from "../../utils/http";

describe("posIdentifyImageService & httpClient multipart FormData upload", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends raw FormData with no Content-Type: application/json header and preserves Authorization + file/branchId fields", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 200,
          message: "OK",
          data: {
            provider: "gemini",
            extracted: {
              englishName: "Panadol",
              arabicName: null,
              activeIngredient: "Paracetamol",
              strength: "500mg",
              dosageForm: "Tablet",
              manufacturer: "GSK",
              barcode: null,
              confidence: 0.9,
              warnings: [],
            },
            candidates: [],
            requiresConfirmation: true,
            warnings: [],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const fd = new FormData();
    const jpeg = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], "box.jpg", {
      type: "image/jpeg",
    });
    fd.append("file", jpeg, "box.jpg");
    fd.append("branchId", "507f1f77bcf86cd799439011");

    const res = await posIdentifyImageService(fd);
    expect(res.ok).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toMatch(/\/sales\/pos\/identify-image$/);
    expect(init?.method).toBe("POST");
    expect(init?.body).toBeInstanceOf(FormData);

    const headers = init?.headers as Headers;
    // Fetch MUST generate multipart/form-data boundary itself; Content-Type must NOT be application/json
    expect(headers.get("Content-Type")).toBeNull();
    expect(headers.get("Authorization")).toBe("Bearer test-jwt-token");
    expect(headers.get("Accept-Language")).toBe("0");

    const sentForm = init?.body as FormData;
    expect(sentForm.get("branchId")).toBe("507f1f77bcf86cd799439011");
    expect(sentForm.get("file")).toBeInstanceOf(File);
    expect((sentForm.get("file") as File).name).toBe("box.jpg");
  });

  it("defensively preserves FormData even if passed to httpClient.post and strips manual Content-Type", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const fd = new FormData();
    fd.append(
      "file",
      new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "med.png", {
        type: "image/png",
      }),
    );

    const res = await httpClient.post("http://localhost:5000/test-upload", fd, {
      requiredAuthToken: true,
      token: "tok",
    });
    expect(res.ok).toBe(true);
    const [, init] = fetchSpy.mock.calls[0];
    expect(init?.body).toBeInstanceOf(FormData);
    expect((init?.headers as Headers).get("Content-Type")).toBeNull();
  });
});
