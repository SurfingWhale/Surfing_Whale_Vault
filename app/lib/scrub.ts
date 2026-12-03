// app/lib/scrub.ts
// The net under the studio: text that must never reach a public page.
//
// Projects used to come from Notion notebooks, where the working sat next to
// the story and a tracker password once went live because it was on the
// wrong side of a heading. Writing in /studio removes the notebook, not the
// risk: a case study about a pipeline is exactly where someone pastes a
// connection string to show the setup. So the server refuses to publish a
// project that carries one, says which block, and the public page drops any
// such block again in case one is already stored.
//
// Deliberately narrow, as it was in Notion: names that say credential and
// prefixes that only ever belong to real tokens. Ordinary prose and code
// (DAX like `KALENDER =`) pass straight through.

const SECRETS: RegExp[] = [
  // NOTION_API_KEY=..., DARKROOM_SECRET=..., SUPABASE_SERVICE_ROLE_KEY: ...
  /\b[A-Z][A-Z0-9_]*(KEY|SECRET|TOKEN|PASSWORD|PASSWD|CREDENTIAL|AUTH|PRIVATE|DSN|DATABASE_ID|API)[A-Z0-9_]*\s*[:=]/,
  // Vendor prefixes that are never anything but a live credential.
  /\b(ntn_|secret_|sk-|sk_live_|ghp_|gho_|github_pat_|AKIA|xox[baprs]-|eyJhbGci)[A-Za-z0-9_-]{6,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  // A database URL with the password in it.
  /\b(postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^\s:/]+:[^\s@/]+@/i,
  // Absolute paths off someone's own machine: the username is usually a
  // real name, and the layout of a private disk is not the site's to publish.
  /(?:^|[\s"'`(])(?:\/Users\/|\/home\/|[A-Za-z]:\\+Users\\+)[A-Za-z0-9._-]+[\/\\]/,
  /\bBearer\s+[A-Za-z0-9._-]{12,}/,
  // "password 123" must not pass; "berbagi satu password" must.
  /\b(password|passcode|passwd|sandi)\b[^.\n]{0,20}\b(?=[A-Za-z!@#$%^&*_-]*\d)[A-Za-z0-9!@#$%^&*_-]{3,40}\b/i,
  /\b(password|passcode|passwd|sandi)\b\s*[:=]\s*\S{3,}/i,
];

/**
 * Repos may only be linked from the public account. Allowlisting what is
 * public means the private handle is never written down here, so it is not in
 * the source either.
 */
const REPO_OWNERS = ["SurfingWhale"];

const FOREIGN_REPO = new RegExp(
  `(?:github\\.com/(?!(?:${REPO_OWNERS.join("|")})\\b)[A-Za-z0-9_.-]+` +
    `|\\b(?!(?:${REPO_OWNERS.join("|")})\\b)[A-Za-z0-9_-]+\\.github\\.io)`,
  "i"
);

/** True when any of the strings looks like a credential or a private repo. */
export function carriesSecret(...parts: (string | undefined)[]): boolean {
  const text = parts.filter(Boolean).join(" ");
  if (!text) return false;
  return FOREIGN_REPO.test(text) || SECRETS.some((re) => re.test(text));
}
