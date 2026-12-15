import crypto from "crypto";

const API_ORIGIN = "https://api.github.com";

export const GITHUB_IMPORT_LIMITS = {
  maxFiles: 400,
  maxFileBytes: 200_000,
  maxTotalBytes: 12_000_000,
};

function encryptionKey() {
  const secret =
    process.env.GITHUB_TOKEN_ENCRYPTION_KEY ||
    process.env.NEXTAUTH_SECRET ||
    process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("GITHUB_TOKEN_ENCRYPTION_KEY must be configured.");
    }
    return crypto.createHash("sha256").update("local-github-token-key").digest();
  }
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptGitHubToken(token) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}

export function decryptGitHubToken(value) {
  const [ivValue, tagValue, ciphertext] = String(value || "").split(".");
  if (!ivValue || !tagValue || !ciphertext) throw new Error("Invalid stored GitHub connection.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivValue, "base64url"));
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
}

export function parseGitHubRepositoryUrl(input) {
  let url;
  try {
    url = new URL(String(input || "").trim());
  } catch {
    throw new Error("Enter a valid GitHub repository URL.");
  }
  if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "github.com") {
    throw new Error("Only https://github.com/owner/repository URLs are supported.");
  }
  const pieces = url.pathname.replace(/^\/+|\/+$/g, "").split("/");
  if (pieces.length !== 2 || !pieces[0] || !pieces[1]) {
    throw new Error("Use a repository URL in the form https://github.com/owner/repository.");
  }
  const owner = pieces[0];
  const repo = pieces[1].replace(/\.git$/i, "");
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
    throw new Error("The repository owner or name is invalid.");
  }
  return { owner, repo, fullName: `${owner}/${repo}`, url: `https://github.com/${owner}/${repo}` };
}

export async function githubFetch(path, { token, method = "GET", body } = {}) {
  const response = await fetch(`${API_ORIGIN}${path}`, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "Collaborative-Code-Editor",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const remaining = response.headers.get("x-ratelimit-remaining");
    const reset = response.headers.get("x-ratelimit-reset");
    let message = data?.message || "GitHub request failed.";
    if (response.status === 403 && remaining === "0") {
      message = `GitHub API rate limit reached${reset ? `. Retry after ${new Date(Number(reset) * 1000).toLocaleTimeString()}` : "."}`;
    }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}

export function repositoryMetadata(repo) {
  return {
    repositoryId: String(repo.id),
    repositoryName: repo.name,
    repositoryOwner: repo.owner?.login || "",
    repositoryUrl: repo.html_url,
    visibility: repo.private ? "private" : "public",
    defaultBranch: repo.default_branch || "main",
    description: repo.description || "",
    updatedAt: repo.updated_at || null,
  };
}

export function isBinaryBuffer(buffer) {
  const sample = buffer.subarray(0, 8000);
  return sample.includes(0);
}
