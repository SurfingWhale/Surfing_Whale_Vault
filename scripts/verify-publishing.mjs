// Run: node scripts/verify-publishing.mjs
//
// What stops a case study from publishing something it must not. Projects
// are written in /studio now (app/lib/projects.ts), not read from Notion, so
// the old gate — Visibility, #Finished, restriction markers, the Technical
// heading split — is gone with Notion. What survives is the net:
// app/lib/scrub.ts, which the project API uses to refuse publishing a block
// that carries a credential, and publicBlocks(), which drops such a block from
// the public page again in case one is stored. Plus embedSrc(), because a live
// embed is an iframe on a public page.
//
// WHY THIS FILE EXISTS. On 2 September 2026 a Notion row marked restricted
// went live for three and a half hours, and a tracker password reached a page
// on the story side of a heading. docs/PUBLISHING-RULES.md §5 lists what must
// never reach a page. This checks it.
//
// Nothing here is a real credential: the fake tokens are assembled at run
// time from a prefix and a body, so no committed line is credential-shaped.
//
// TWO FAILURE MODES, AND BOTH ARE CHECKED. Too loose publishes a secret. Too
// tight withholds ordinary prose, and then gets loosened by whoever it
// annoys. The "must publish" set is §5's: naming a password is not leaking
// one, and a DAX assignment like `KALENDER =` is not an env var.
//
// Proved against the bug: emptying SECRETS in scrub.ts turns the 14 pattern
// checks red (the two repo checks are the handle allowlist, not SECRETS)
// while the must-publish checks stay green; making
// publicBlocks return its input unfiltered turns the publicBlocks checks red;
// letting embedSrc accept any string turns the embed checks red.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = mkdtempSync(join(tmpdir(), 'sw-publishing-'));

// TypeScript with extensionless imports and an @/ alias: CommonJS output
// resolves the relative ones, and NODE_PATH lets supabase-js load. The db
// layer is never called — only pure functions are.
try {
  execFileSync('npx', ['tsc', 'app/lib/projects.ts', 'app/lib/scrub.ts', '--outDir', OUT,
    '--module', 'commonjs', '--target', 'es2022', '--moduleResolution', 'node',
    '--skipLibCheck', '--esModuleInterop'], { cwd: ROOT, stdio: 'pipe' });
} catch { /* type errors only; the emit is verified next */ }

const scrubJs = join(OUT, 'scrub.js');
const projectsJs = join(OUT, 'projects.js');
if (!existsSync(scrubJs) || !existsSync(projectsJs)) {
  console.error('tsc emitted nothing — cannot check the net'); process.exit(2);
}
writeFileSync(join(OUT, 'package.json'), '{"type":"commonjs"}');
process.env.NODE_PATH = join(ROOT, 'node_modules');
const { Module } = await import('node:module');
Module._initPaths();
const req = createRequire(import.meta.url);
const { carriesSecret } = req(scrubJs);
const { publicBlocks, embedSrc, SUPERSEDED } = req(projectsJs);

let fail = 0;
const check = (ok, name, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
  if (!ok) fail++;
};

// Guard: the functions under test are real functions, not a stub that passes.
console.log('\n── guard ────────────────────────────────────────────────────────');
check(typeof carriesSecret === 'function' && typeof publicBlocks === 'function' && typeof embedSrc === 'function',
  'scrub and projects compiled and export what is checked');
check(SUPERSEDED && Object.keys(SUPERSEDED).length >= 6, 'old Notion addresses still redirect');

const NTN = 'ntn_' + 'A1b2C3d4E5f6G7h8';
const SK = 'sk-' + 'A1b2C3d4E5f6G7h8';
const GHP = 'ghp_' + 'A1b2C3d4E5f6G7h8';
const AKIA = 'AKIA' + 'IOSFODNN7EXAMPLE';
const XOX = 'xoxb-' + '123456789012-abcdef';
const JWT = 'eyJhbGci' + 'OiJIUzI1NiIsInR5cCI6';
const PG = 'postgresql://' + 'postgres:' + 'hunter2pass@db.example.co:5432/postgres';

console.log('\n── credentials never reach a page ──────────────────────────────');
for (const [label, text] of [
  ['an env assignment naming a key', 'NOTION_API_KEY=' + NTN],
  ['a service-role key line', 'SUPABASE_SERVICE_ROLE_KEY: ' + JWT],
  ['a bare Notion token', 'The integration uses ' + NTN + ' to read.'],
  ['an OpenAI-shaped key', 'Set it to ' + SK],
  ['a GitHub token', 'Deploy with ' + GHP],
  ['an AWS access key id', 'Access key ' + AKIA],
  ['a Slack bot token', 'Bot token ' + XOX],
  ['a JWT', 'anon ' + JWT],
  ['a database URL with its password', 'Connect to ' + PG],
  ['a private key block', '-----BEGIN RSA PRIVATE KEY-----'],
  ['a bearer token', 'Authorization: Bearer abcdef0123456789'],
  ['a password with a value', 'password: hunter2'],
  ['a quoted password value', 'lalu input password 123 di form itu'],
  ['a path off a personal machine', 'Notebook at /Users/someone/Documents/x.ipynb'],
  ['a repo under another owner', 'Repo: https://github.com/someone-else/private-thing'],
  ['a github.io site under another owner', 'Live at https://someone-else.github.io/app'],
]) check(carriesSecret(text) === true, label);

console.log('\n── it must not be too tight ────────────────────────────────────');
for (const [label, text] of [
  ['ordinary prose publishes', 'The dashboard reconciles on working days.'],
  ['naming a password publishes', 'Mereka berbagi satu password untuk semua staf.'],
  ['a DAX assignment publishes', 'KALENDER = CALENDAR(DATE(2026,1,1), DATE(2026,12,31))'],
  ['the word key in prose publishes', 'The key finding was that nobody re-types the chat.'],
  ['a table of figures publishes', 'Region | Courts | Population\nPondok Aren | 14 | 180,000'],
  ['a repo under the public account publishes', 'https://github.com/SurfingWhale/surfing_whale'],
]) check(carriesSecret(text) === false, label);

console.log('\n── publicBlocks: the public page drops what slipped through ────');
const blocks = [
  { kind: 'paragraph', text: 'An ordinary opening.' },
  { kind: 'code', text: 'NOTION_API_KEY=' + NTN },
  { kind: 'image', text: 'A map', url: 'https://example.supabase.co/x.webp', caption: 'token ' + GHP },
  { kind: 'embed', text: 'Map', url: 'javascript:alert(1)' },
  { kind: 'embed', text: 'Map', url: '/maps/padel.html' },
  { kind: 'table', text: 'A | B\n1 | 2' },
];
const out = publicBlocks(blocks);
check(out.length === 3, 'three of six blocks survive', `${out.length} survived`);
check(!out.some((b) => (b.text + (b.caption ?? '')).includes(NTN.slice(0, 6)) || (b.caption ?? '').includes('ghp_')),
  'a secret in text or a caption is dropped');
check(!out.some((b) => (b.url ?? '').startsWith('javascript:')), 'a javascript: embed is dropped');
check(out.some((b) => b.kind === 'table') && out.some((b) => b.url === '/maps/padel.html'),
  'a table and a same-site embed are kept');

console.log('\n── embedSrc: what an iframe may load ───────────────────────────');
check(embedSrc('https://example.com/map') === 'https://example.com/map', 'https is allowed');
check(embedSrc('/maps/coffee.html') === '/maps/coffee.html', 'a path on this site is allowed');
for (const [label, s] of [
  ['plain http', 'http://example.com'],
  ['javascript:', 'javascript:alert(1)'],
  ['data:', 'data:text/html,<script>1</script>'],
  ['protocol-relative', '//evil.example/x'],
  ['empty', ''],
]) check(embedSrc(s) === null, `${label} is refused`);

console.log(`\n${fail ? `${fail} FAILED` : 'All checks passed.'}`);
process.exit(fail ? 1 : 0);
