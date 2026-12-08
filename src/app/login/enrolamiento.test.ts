import { describe, expect, it, vi } from "vitest";
import { ERROR_YA_ENROLADO, prepararEnrolamiento } from "./enrolamiento";

type Factor = { id: string; factor_type: string; status: string };

function auth(all: Factor[]) {
  const unenroll = vi.fn(async () => ({ data: {}, error: null }));
  const enroll = vi.fn(async () => ({ data: { id: "f-nuevo", totp: { qr_code: "qr", secret: "sec" } }, error: null }));
  const listFactors = vi.fn(async () => ({ data: { all, totp: [], phone: [] }, error: null }));
  const a = { mfa: { listFactors, unenroll, enroll } } as unknown as Parameters<typeof prepararEnrolamiento>[0];
  return { a, unenroll, enroll };
}

describe("prepararEnrolamiento", () => {
  it("rechaza si ya hay un TOTP verificado y no toca nada", async () => {
    const { a, unenroll, enroll } = auth([
      { id: "v", factor_type: "totp", status: "verified" },
      { id: "u", factor_type: "totp", status: "unverified" },
    ]);
    expect(await prepararEnrolamiento(a)).toEqual({ error: ERROR_YA_ENROLADO });
    expect(unenroll).not.toHaveBeenCalled();
    expect(enroll).not.toHaveBeenCalled();
  });

  it("borra solo los factores sin verificar y enrola", async () => {
    const { a, unenroll, enroll } = auth([
      { id: "u1", factor_type: "totp", status: "unverified" },
      { id: "p", factor_type: "phone", status: "unverified" },
    ]);
    expect(await prepararEnrolamiento(a)).toEqual({ factorId: "f-nuevo", qr: "qr", secreto: "sec" });
    expect(unenroll).toHaveBeenCalledTimes(1);
    expect(unenroll).toHaveBeenCalledWith({ factorId: "u1" });
    expect(enroll).toHaveBeenCalledTimes(1);
  });

  it("si no puede listar los factores, no enrola", async () => {
    const { a, enroll } = auth([]);
    (a.mfa as unknown as { listFactors: () => Promise<unknown> }).listFactors = async () => ({
      data: null,
      error: new Error("x"),
    });
    expect("error" in (await prepararEnrolamiento(a))).toBe(true);
    expect(enroll).not.toHaveBeenCalled();
  });
});
