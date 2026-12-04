import { describe, expect, it } from "vitest";
import { checkTarget, type FetchLike } from "../src/core/check.ts";

const target = { id: "example", name: "Example", url: "https://example.com" };
const NOW = Date.parse("2026-12-04T12:00:00.000Z");

/** Relógio falso: cada chamada avança `step` ms. */
function fakeClock(start: number, step: number) {
  let t = start - step;
  return () => (t += step);
}

const respond = (status: number): FetchLike => async () => ({ status, body: null });

describe("checkTarget", () => {
  it("registra sucesso com status e latência quando o alvo responde 200", async () => {
    const r = await checkTarget(target, { fetch: respond(200), timeoutMs: 1000, clock: fakeClock(NOW, 120) });
    expect(r).toEqual({ target: "example", t: "2026-12-04T12:00:00.000Z", ok: true, status: 200, latencyMs: 120 });
  });

  it("considera 3xx como sucesso", async () => {
    const r = await checkTarget(target, { fetch: respond(301), timeoutMs: 1000, clock: fakeClock(NOW, 5) });
    expect(r.ok).toBe(true);
  });

  it.each([404, 500, 503])("registra falha com status %d", async (status) => {
    const r = await checkTarget(target, { fetch: respond(status), timeoutMs: 1000, clock: fakeClock(NOW, 5) });
    expect(r).toMatchObject({ ok: false, status });
    expect(r.error).toBe(`HTTP ${status}`);
  });

  it("registra falha sem status em erro de rede", async () => {
    const fetch: FetchLike = async () => {
      throw new TypeError("fetch failed", { cause: { code: "ENOTFOUND" } });
    };
    const r = await checkTarget(target, { fetch, timeoutMs: 1000, clock: fakeClock(NOW, 5) });
    expect(r).toMatchObject({ ok: false, status: null, error: "ENOTFOUND" });
  });

  it("aborta e registra 'timeout' quando o alvo não responde a tempo", async () => {
    let aborted = false;
    const fetch: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener("abort", () => {
          aborted = true;
          reject(new DOMException("aborted", "AbortError"));
        });
      });
    const r = await checkTarget(target, { fetch, timeoutMs: 20, clock: fakeClock(NOW, 20) });
    expect(aborted).toBe(true);
    expect(r).toMatchObject({ ok: false, status: null, error: "timeout" });
  });

  it("descarta o corpo da resposta", async () => {
    let cancelled = false;
    const fetch: FetchLike = async () => ({
      status: 200,
      body: { cancel: async () => void (cancelled = true) },
    });
    await checkTarget(target, { fetch, timeoutMs: 1000, clock: fakeClock(NOW, 1) });
    expect(cancelled).toBe(true);
  });

  it("faz GET na URL do alvo com redirecionamento seguido", async () => {
    const calls: Array<{ url: string; method: string; redirect: string }> = [];
    const fetch: FetchLike = async (url, init) => {
      calls.push({ url, method: init.method, redirect: init.redirect });
      return { status: 200, body: null };
    };
    await checkTarget(target, { fetch, timeoutMs: 1000, clock: fakeClock(NOW, 1) });
    expect(calls).toEqual([{ url: "https://example.com", method: "GET", redirect: "follow" }]);
  });
});
