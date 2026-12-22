#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const MAX_BYTES = 50 * 1024 * 1024;
const SUBTYPES = ['Highlight', 'Underline', 'StrikeOut', 'Squiggly', 'Text', 'FreeText', 'Ink', 'Stamp', 'Popup', 'Caret', 'Line', 'Square', 'Circle'];

export function auditPdfAnnotations(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 8) throw new Error('Input must be a non-empty PDF buffer');
  if (buf.length > MAX_BYTES) throw new Error(`File exceeds ${MAX_BYTES} byte safety cap`);
  const head = buf.subarray(0, 1024).toString('latin1');
  if (!head.includes('%PDF-')) throw new Error('Missing %PDF- header');
  const raw = buf.toString('latin1');

  const counts = Object.create(null);
  let totalMarkup = 0;
  for (const st of SUBTYPES) {
    const matches = raw.match(new RegExp(`/Subtype\\s*/${st}\\b`, 'g'));
    const n = matches ? matches.length : 0;
    if (n > 0) {
      counts[st] = n;
      totalMarkup += n;
    }
  }
  const authors = new Set();
  for (const m of raw.matchAll(/\/T\s*\(([^()\\]{1,120})\)/g)) {
    authors.add(m[1]);
  }
  const replyLinks = (raw.match(/\/IRT\s+\d+\s+\d+\s+R/g) || []).length;
  const eofMarkers = (raw.match(/%%EOF/g) || []).length;
  const hasAppearanceStreams = /\/AP\s*<</.test(raw);

  return {
    bytes: buf.length,
    totalMarkup,
    counts,
    authors: [...authors].sort(),
    replyLinks,
    hasAppearanceStreams,
    eofMarkers,
    status: totalMarkup > 0 ? 'ANNOTATED' : 'CLEAN',
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (!args.length || args.includes('--help') || args.includes('-h')) {
    console.log('Usage: node cli.mjs <file.pdf> [--json]\nAudit PDF markup annotations locally (zero uploads).');
    process.exit(0);
  }
  const file = args.find((a) => !a.startsWith('-'));
  const asJson = args.includes('--json');
  const stat = fs.statSync(file);
  if (stat.size > MAX_BYTES) {
    console.error(`Error: ${file} exceeds 50 MB limit`);
    process.exit(2);
  }
  const res = auditPdfAnnotations(fs.readFileSync(file));
  if (asJson) {
    console.log(JSON.stringify({ file: path.basename(file), ...res }, null, 2));
  } else {
    console.log(`File: ${path.basename(file)} (${res.bytes} bytes)`);
    console.log(`Status: ${res.status} | Total markup annotations: ${res.totalMarkup} | Reply chains: ${res.replyLinks}`);
    console.log(`Subtypes: ${JSON.stringify(res.counts)}`);
    console.log(`Authors: ${res.authors.join(', ') || '(none)'}`);
    console.log(`Revisions (%%EOF): ${res.eofMarkers} | Appearance streams: ${res.hasAppearanceStreams}`);
  }
}
