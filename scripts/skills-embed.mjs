#!/usr/bin/env node
// HCD-095: only published tags, never the current mem binary or working tree.
import { readFileSync, readdirSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

export function snapshot({ source, tag, destination, recordOnly = false }) {
  if (!/^v[0-9]+\.[0-9]+\.[0-9]+$/.test(tag ?? '')) throw new Error('tag publicado obligatorio: vMAJOR.MINOR.PATCH');
  const git = (...args) => execFileSync('git', ['-C', source, ...args], { maxBuffer: 4 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  // Fully qualified refs prevent a branch/worktree from standing in for the tag.
  const ref = `refs/tags/${tag}`;
  git('rev-parse', '--verify', `${ref}^{commit}`);
  const names = readdirSync(destination, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort();
  if (!names.length) throw new Error('sin skills');
  const hash = b => createHash('sha256').update(b).digest('hex');
  const manifest = { schema: 1, tag, mem_version: tag.slice(1), skills: {} };
  const writes = [];
  for (const name of names) {
    let raw, canonical;
    for (const path of [`infrastructure/templates/${name}/SKILL.md`, `infrastructure/templates/hcd/${name}/SKILL.md`, `infrastructure/templates/expand/${name}/SKILL.md`]) {
      try { raw = git('show', `${ref}:${path}`); canonical = path; break; } catch { /* absent in this tag */ }
    }
    const target = join(destination, name, 'SKILL.md');
    const current = readFileSync(target);
    if (!recordOnly && !canonical) throw new Error(`${name}: sin SKILL.md canónico en ${tag}; no se copió ninguna skill`);
    const bytes = recordOnly ? current : raw;
    const verified = !!canonical && (!recordOnly || current.equals(raw));
    if (!verified) manifest.mem_version = ''; // Whole baseline remains unknown.
    manifest.skills[name] = { sha256: hash(bytes), source: verified ? canonical : '' };
    if (!recordOnly) writes.push([target, bytes]);
  }
  // Validate the entire inventory before touching it; manifest is committed last.
  const atomic = (path, bytes) => {
    const temp = `${path}.tmp-${process.pid}`;
    try { writeFileSync(temp, bytes); renameSync(temp, path); }
    finally { try { unlinkSync(temp); } catch { /* renamed/already absent */ } }
  };
  for (const [path, bytes] of writes) atomic(path, bytes);
  atomic(join(destination, 'provenance.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  const [source, tag, destination, mode] = process.argv.slice(2);
  try {
    if (!source || !tag || !destination || (mode && mode !== '--record')) throw new Error('uso: node scripts/skills-embed.mjs <repo gomemory> <tag> <skills dir> [--record]');
    const manifest = snapshot({ source, tag, destination, recordOnly: mode === '--record' });
    console.log(`Skills: ${manifest.mem_version || 'sin versión verificable'} (tag contrastado: ${tag})`);
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
