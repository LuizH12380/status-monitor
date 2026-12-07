import { describe, expect, it } from "vitest";
import { createGitHubIssueTracker, GitHubApiError, type ApiFetch } from "../src/core/github-issues.ts";

interface Call {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
}

/** fetch falso: registra chamadas e responde com a fila informada. */
function fakeFetch(...responses: Array<{ status: number; json?: unknown }>) {
  const calls: Call[] = [];
  const fetch: ApiFetch = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: init.body ? JSON.parse(init.body) : undefined });
    const res = responses.shift() ?? { status: 200, json: {} };
    return {
      status: res.status,
      ok: res.status >= 200 && res.status < 300,
      json: async () => res.json,
      text: async () => JSON.stringify(res.json ?? {}),
    };
  };
  return { fetch, calls };
}

const make = (fetch: ApiFetch) => createGitHubIssueTracker({ fetch, token: "t0k3n", repo: "owner/repo" });

describe("createGitHubIssueTracker", () => {
  it("lista issues abertas com a label (filtro local), autenticado, e descarta pull requests", async () => {
    const incident = [{ name: "incident" }];
    const { fetch, calls } = fakeFetch({
      status: 200,
      json: [
        { number: 1, title: "issue", body: "corpo", labels: incident },
        { number: 2, title: "pr", body: null, labels: incident, pull_request: { url: "x" } },
        { number: 3, title: "sem label", body: "corpo", labels: [{ name: "bug" }] },
        { number: 4, title: "label como string", body: null, labels: ["incident"] },
      ],
    });
    const issues = await make(fetch).listOpen("incident");
    expect(issues).toEqual([
      { number: 1, title: "issue", body: "corpo" },
      { number: 4, title: "label como string", body: null },
    ]);
    // Sem `labels=` na query: o filtro por label da API é eventualmente consistente
    // (issue recém-criada some por ~1 s), o que causaria duplicatas.
    expect(calls[0]).toMatchObject({
      url: "https://api.github.com/repos/owner/repo/issues?state=open&per_page=100",
      method: "GET",
    });
    expect(calls[0]?.headers).toMatchObject({
      authorization: "Bearer t0k3n",
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
    });
  });

  it("cria issue com título, corpo e labels e devolve o número", async () => {
    const { fetch, calls } = fakeFetch({ status: 201, json: { number: 42 } });
    const n = await make(fetch).create({ title: "t", body: "b", labels: ["incident"] });
    expect(n).toBe(42);
    expect(calls[0]).toMatchObject({
      url: "https://api.github.com/repos/owner/repo/issues",
      method: "POST",
      body: { title: "t", body: "b", labels: ["incident"] },
    });
  });

  it("comenta e fecha a issue como concluída", async () => {
    const { fetch, calls } = fakeFetch({ status: 201, json: {} }, { status: 200, json: {} });
    const tracker = make(fetch);
    await tracker.comment(7, "voltou");
    await tracker.close(7);
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      "POST https://api.github.com/repos/owner/repo/issues/7/comments",
      "PATCH https://api.github.com/repos/owner/repo/issues/7",
    ]);
    expect(calls[0]?.body).toEqual({ body: "voltou" });
    expect(calls[1]?.body).toEqual({ state: "closed", state_reason: "completed" });
  });

  it("ensureLabel cria a label e aceita 422 (já existe)", async () => {
    const { fetch, calls } = fakeFetch({ status: 422, json: { message: "Validation Failed" } });
    await expect(make(fetch).ensureLabel("incident")).resolves.toBeUndefined();
    expect(calls[0]).toMatchObject({ url: "https://api.github.com/repos/owner/repo/labels", method: "POST" });
    expect(calls[0]?.body).toMatchObject({ name: "incident" });
  });

  it("lança GitHubApiError com status e caminho em resposta não-2xx", async () => {
    const { fetch } = fakeFetch({ status: 403, json: { message: "Resource not accessible by integration" } });
    const err = await make(fetch).create({ title: "t", body: "b", labels: [] }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GitHubApiError);
    expect(err).toMatchObject({ status: 403 });
    expect((err as Error).message).toContain("POST /repos/owner/repo/issues");
    expect((err as Error).message).toContain("Resource not accessible by integration");
  });

  it("rejeita repo fora do formato owner/name", () => {
    expect(() => createGitHubIssueTracker({ fetch: fakeFetch().fetch, token: "x", repo: "invalido" })).toThrow(/owner\/name/);
  });
});
