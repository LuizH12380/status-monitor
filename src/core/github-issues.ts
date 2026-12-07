/** Cliente mínimo da API REST de issues do GitHub, com fetch injetado. */
import type { IssueTracker, OpenIssue } from "./alerts.ts";

export type ApiFetch = (
  url: string,
  init: { method: "GET" | "POST" | "PATCH"; headers: Record<string, string>; body?: string },
) => Promise<{ status: number; ok: boolean; json(): Promise<unknown>; text(): Promise<string> }>;

export interface GitHubTrackerOptions {
  fetch: ApiFetch;
  token: string;
  /** "owner/name", como em GITHUB_REPOSITORY. */
  repo: string;
  apiUrl?: string;
}

export class GitHubApiError extends Error {
  override name = "GitHubApiError";
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const REPO_RE = /^[\w.-]+\/[\w.-]+$/;

export function createGitHubIssueTracker(opts: GitHubTrackerOptions): IssueTracker {
  if (!REPO_RE.test(opts.repo)) throw new Error(`repo deve estar no formato owner/name (recebido: ${JSON.stringify(opts.repo)})`);
  const base = (opts.apiUrl ?? "https://api.github.com").replace(/\/$/, "");
  const prefix = `/repos/${opts.repo}`;

  async function call(method: "GET" | "POST" | "PATCH", path: string, body?: unknown, allow: number[] = []): Promise<unknown> {
    const res = await opts.fetch(base + path, {
      method,
      headers: {
        authorization: `Bearer ${opts.token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "status-monitor",
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (res.ok || allow.includes(res.status)) return res.status === 204 ? null : res.json();
    let detail = "";
    try {
      const parsed = JSON.parse(await res.text()) as { message?: unknown };
      if (typeof parsed.message === "string") detail = `: ${parsed.message}`;
    } catch {
      // corpo não-JSON: fica só o status
    }
    throw new GitHubApiError(res.status, `${method} ${path.split("?")[0]} -> HTTP ${res.status}${detail}`);
  }

  return {
    async listOpen(label) {
      // Filtra a label localmente: no teste ponta a ponta o filtro `labels=` da API omitiu uma
      // issue recém-criada por ~1-2 s. A listagem toda também é eventualmente consistente
      // (segundos); o intervalo de 30 min + `concurrency` do workflow cobre essa janela.
      const raw = (await call("GET", `${prefix}/issues?state=open&per_page=100`)) as Array<
        OpenIssue & { pull_request?: unknown; labels?: Array<string | { name?: string }> }
      >;
      const hasLabel = (i: (typeof raw)[number]) => (i.labels ?? []).some((l) => (typeof l === "string" ? l : l.name) === label);
      return raw
        .filter((i) => !i.pull_request && hasLabel(i))
        .map(({ number, title, body }) => ({ number, title, body: body ?? null }));
    },
    async ensureLabel(label) {
      // 422 = label já existe.
      await call("POST", `${prefix}/labels`, { name: label, color: "d73a4a", description: "Aberta automaticamente pelo status-monitor" }, [422]);
    },
    async create(input) {
      const created = (await call("POST", `${prefix}/issues`, input)) as { number: number };
      return created.number;
    },
    async comment(number, body) {
      await call("POST", `${prefix}/issues/${number}/comments`, { body });
    },
    async close(number) {
      await call("PATCH", `${prefix}/issues/${number}`, { state: "closed", state_reason: "completed" });
    },
  };
}
