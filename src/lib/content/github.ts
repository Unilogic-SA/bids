/**
 * The few GitHub calls publishing needs, with plain fetch and the App's
 * installation token. Every write goes through assertPublishablePaths first.
 */

import { CONTENT_REPO, GitHubError, getInstallationToken, githubHeaders, readGitHubAppConfig, type GitHubAppConfig } from "./github-app"
import { assertPublishablePaths } from "./paths"
import type { FileChange, MainFile } from "./publish-plan"
import { checkStateFrom, type CheckState } from "./publish-status"

const API = "https://api.github.com"
const REPO_PATH = `/repos/${CONTENT_REPO.owner}/${CONTENT_REPO.name}`
export const QUALITY_CHECK_NAME = "Quality"
export const DEPLOY_WORKFLOW_FILE = "deploy-cloudflare.yml"

export class GitHubContentClient {
  constructor(
    private readonly config: GitHubAppConfig,
    private readonly transport: typeof fetch = fetch
  ) {}

  static fromEnv(): GitHubContentClient | null {
    const config = readGitHubAppConfig()
    return config ? new GitHubContentClient(config) : null
  }

  private async call<T>(step: string, path: string, init: RequestInit = {}): Promise<T> {
    const token = await getInstallationToken(this.config, this.transport)
    const response = await this.transport(`${API}${path}`, { ...init, headers: { ...githubHeaders(token), ...(init.headers ?? {}) } })
    if (!response.ok) throw new GitHubError(step, response.status)
    if (response.status === 204) return undefined as T
    return (await response.json()) as T
  }

  async mainHead(): Promise<{ commitSha: string; treeSha: string }> {
    const ref = await this.call<{ object: { sha: string } }>("read main", `${REPO_PATH}/git/ref/heads/main`)
    const commit = await this.call<{ tree: { sha: string } }>("read main commit", `${REPO_PATH}/git/commits/${ref.object.sha}`)
    return { commitSha: ref.object.sha, treeSha: commit.tree.sha }
  }

  /** A file on main (or another ref): its blob sha and, for text, its text. Missing files give nulls. */
  async readFile(path: string, ref = "main"): Promise<MainFile> {
    const token = await getInstallationToken(this.config, this.transport)
    const response = await this.transport(`${API}${REPO_PATH}/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`, { headers: githubHeaders(token) })
    if (response.status === 404) return { sha: null, text: null }
    if (!response.ok) throw new GitHubError("read file", response.status)
    const data = (await response.json()) as { sha?: string; content?: string; encoding?: string; type?: string }
    if (data.type !== "file" || !data.sha) return { sha: null, text: null }
    const text = data.encoding === "base64" && typeof data.content === "string" && !path.endsWith(".webp") ? decodeBase64Utf8(data.content) : null
    return { sha: data.sha, text }
  }

  /** The text of an older version of a file, by its blob sha. */
  async readBlobText(sha: string): Promise<string | null> {
    const data = await this.call<{ content?: string; encoding?: string }>("read blob", `${REPO_PATH}/git/blobs/${encodeURIComponent(sha)}`)
    return data.encoding === "base64" && typeof data.content === "string" ? decodeBase64Utf8(data.content) : null
  }

  /** One commit for the whole batch on a new branch from main. */
  async commitToNewBranch(input: { branch: string; message: string; changes: FileChange[]; base: { commitSha: string; treeSha: string } }) {
    assertPublishablePaths(input.changes.map((change) => change.path))
    if (!/^content\/[0-9-]+$/.test(input.branch)) throw new Error("Publish branches live under content/")

    const tree: Array<{ path: string; mode: "100644"; type: "blob"; sha: string | null }> = []
    for (const change of input.changes) {
      if ("delete" in change) {
        tree.push({ path: change.path, mode: "100644", type: "blob", sha: null })
        continue
      }
      const blob = await this.call<{ sha: string }>("write file", `${REPO_PATH}/git/blobs`, {
        method: "POST",
        body: JSON.stringify({ content: change.content, encoding: change.encoding }),
      })
      tree.push({ path: change.path, mode: "100644", type: "blob", sha: blob.sha })
    }

    const newTree = await this.call<{ sha: string }>("write tree", `${REPO_PATH}/git/trees`, {
      method: "POST",
      body: JSON.stringify({ base_tree: input.base.treeSha, tree }),
    })
    const commit = await this.call<{ sha: string }>("write commit", `${REPO_PATH}/git/commits`, {
      method: "POST",
      body: JSON.stringify({ message: input.message, tree: newTree.sha, parents: [input.base.commitSha] }),
    })
    await this.call("create branch", `${REPO_PATH}/git/refs`, {
      method: "POST",
      body: JSON.stringify({ ref: `refs/heads/${input.branch}`, sha: commit.sha }),
    })
    return { commitSha: commit.sha }
  }

  async openPullRequest(input: { branch: string; title: string; body: string }) {
    const pull = await this.call<{ number: number; node_id: string; html_url: string }>("open pull request", `${REPO_PATH}/pulls`, {
      method: "POST",
      body: JSON.stringify({ title: input.title, body: input.body, head: input.branch, base: "main" }),
    })
    return { number: pull.number, nodeId: pull.node_id, url: pull.html_url }
  }

  /** Needs "Allow auto-merge" on the repository. False when GitHub refused, so admin merges instead. */
  async enableAutoMerge(pullNodeId: string): Promise<boolean> {
    try {
      const data = await this.call<{ errors?: unknown[] }>("turn on auto-merge", "/graphql", {
        method: "POST",
        body: JSON.stringify({
          query: "mutation($id: ID!) { enablePullRequestAutoMerge(input: { pullRequestId: $id, mergeMethod: SQUASH }) { clientMutationId } }",
          variables: { id: pullNodeId },
        }),
      })
      return !data.errors || data.errors.length === 0
    } catch {
      return false
    }
  }

  async pullFacts(number: number): Promise<{
    state: "open" | "closed"
    merged: boolean
    mergeableState: string | null
    headSha: string
    mergeCommitSha: string | null
    autoMergeOn: boolean
  }> {
    const pull = await this.call<{
      state: "open" | "closed"
      merged: boolean
      mergeable_state?: string | null
      head: { sha: string }
      merge_commit_sha: string | null
      auto_merge: unknown
    }>("read pull request", `${REPO_PATH}/pulls/${number}`)
    return {
      state: pull.state,
      merged: pull.merged,
      mergeableState: pull.mergeable_state ?? null,
      headSha: pull.head.sha,
      mergeCommitSha: pull.merged ? pull.merge_commit_sha : null,
      autoMergeOn: Boolean(pull.auto_merge),
    }
  }

  async qualityState(sha: string): Promise<CheckState> {
    const data = await this.call<{ check_runs: Array<{ name: string; status: string; conclusion: string | null; started_at: string | null }> }>(
      "read checks",
      `${REPO_PATH}/commits/${encodeURIComponent(sha)}/check-runs?check_name=${encodeURIComponent(QUALITY_CHECK_NAME)}&per_page=20`
    )
    const runs = data.check_runs
      .filter((run) => run.name === QUALITY_CHECK_NAME)
      .sort((a, b) => (b.started_at ?? "").localeCompare(a.started_at ?? ""))
    return checkStateFrom(runs)
  }

  async deployState(mergeCommitSha: string): Promise<CheckState> {
    const data = await this.call<{ workflow_runs: Array<{ status: string; conclusion: string | null; created_at: string }> }>(
      "read deploy",
      `${REPO_PATH}/actions/workflows/${DEPLOY_WORKFLOW_FILE}/runs?head_sha=${encodeURIComponent(mergeCommitSha)}&per_page=5`
    )
    const runs = [...data.workflow_runs].sort((a, b) => b.created_at.localeCompare(a.created_at))
    return checkStateFrom(runs)
  }

  async updateBranch(number: number, expectedHeadSha: string) {
    await this.call("update branch", `${REPO_PATH}/pulls/${number}/update-branch`, {
      method: "PUT",
      body: JSON.stringify({ expected_head_sha: expectedHeadSha }),
    })
  }

  async merge(number: number, headSha: string) {
    await this.call("merge", `${REPO_PATH}/pulls/${number}/merge`, {
      method: "PUT",
      body: JSON.stringify({ merge_method: "squash", sha: headSha }),
    })
  }
}

function encodePath(path: string) {
  return path.split("/").map(encodeURIComponent).join("/")
}

function decodeBase64Utf8(value: string) {
  const binary = atob(value.replace(/\s+/g, ""))
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)
  return new TextDecoder().decode(bytes)
}

/** Cloudflare Preview URL for a pull request, as CI deploys it. */
export function previewUrlFor(pullNumber: number) {
  return `https://pr-${pullNumber}-openbid.unilogic.workers.dev`
}

export function pullUrlFor(pullNumber: number) {
  return `https://github.com/${CONTENT_REPO.owner}/${CONTENT_REPO.name}/pull/${pullNumber}`
}
