import assert from 'node:assert/strict';
import { auditPdfAnnotations } from './cli.mjs';

const sample = Buffer.from(
  '%PDF-1.7\n1 0 obj << /Type /Annot /Subtype /Highlight /T (Alex) /AP << /N 2 0 R >> >> endobj\n' +
  '2 0 obj << /Type /Annot /Subtype /FreeText /T (Jordan) /IRT 1 0 R >> endobj\n%%EOF\n',
  'latin1'
);
const r = auditPdfAnnotations(sample);
assert.equal(r.totalMarkup, 2);
assert.equal(r.counts.Highlight, 1);
assert.equal(r.counts.FreeText, 1);
assert.deepEqual(r.authors, ['Alex', 'Jordan']);
assert.equal(r.replyLinks, 1);
assert.equal(r.hasAppearanceStreams, true);
assert.equal(r.eofMarkers, 1);
assert.equal(r.status, 'ANNOTATED');

const clean = Buffer.from('%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n', 'latin1');
assert.equal(auditPdfAnnotations(clean).status, 'CLEAN');
assert.throws(() => auditPdfAnnotations(Buffer.from('not a pdf')), /Missing %PDF-/);
console.log('pdf-annotations-audit: 3/3 tests passed');
