// Fastest Bulk IBAN Checksum Validator in Node — main.ts (Node 22, program/v1)
//
// Reads candidate IBANs, one per line, from /input/<id>.in (the only file in
// /input) and writes '<CC> VALID' / '<CC> INVALID' (or 'XX INVALID' when the
// first two non-space characters are not both ASCII letters) per line to
// /output/<id>.out. Every input line gets one answer line, empty and
// spaces-only lines included.
//
// One pass over the input bytes: spaces skipped, a-z upper-cased as they
// come. The body (from character 4 on) is accumulated as a plain number —
// a digit appends one decimal digit, a letter appends its two-digit value
// 10..35 — and reduced mod 97 only when it passes 1e12, so the value stays
// far below 2^53 and every step is exact. At the end of a line the first
// four characters are appended (that is the brief's move-to-the-end) and
// the total is checked for 1 mod 97. No BigInt, no regex, no per-line
// strings or allocations: answers are written into one preallocated Buffer.
//
// A line that is already known invalid (bad leading characters, a letter
// in the check digits, a non-alphanumeric in the body, or a 35th character)
// needs no more scanning than finding its LF, which Buffer.indexOf does in
// native code. Body bytes go through two 256-entry tables (value and
// multiplier, lower case folded in), which beat range checks on the
// practice test.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const inputDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const names = readdirSync(inputDir);
let inName = '';
for (let k = 0; k < names.length; k++) {
  if (names[k].endsWith('.in')) { inName = names[k]; break; }
}
if (inName === '') inName = names[0];
const id = inName.endsWith('.in') ? inName.slice(0, -3) : inName;

const buf = readFileSync(join(inputDir, inName));
const n = buf.length;

// VAL[c]: digit/letter value of byte c (a-z folded to A-Z), -1 if neither.
// MUL[c]: 10 for a digit, 100 for a letter (its value has two digits).
const VAL = new Int16Array(256).fill(-1);
const MUL = new Int16Array(256);
for (let d = 0; d < 10; d++) { VAL[48 + d] = d; MUL[48 + d] = 10; }
for (let l = 0; l < 26; l++) {
  VAL[65 + l] = 10 + l; MUL[65 + l] = 100;
  VAL[97 + l] = 10 + l; MUL[97 + l] = 100;
}

// Answers are at most 11 bytes per line and lines are usually far longer
// than that, so the input size is a good first allocation; grow if a test
// of mostly empty/short lines overflows it.
let out = Buffer.allocUnsafe(n > 65536 ? n : 65536);
let o = 0;

let len = 0;      // non-space characters seen on this line
let bad = 0;      // pattern already broken (or length already over 34)
let cc0 = 88;     // 'X'
let cc1 = 88;     // 'X'
let lead = 0;     // leading ASCII letters so far (0, 1 or 2)
let v0 = 0;       // value 10..35 of the first letter
let v1 = 0;       // value 10..35 of the second letter
let chk = 0;      // the two check digits as a number 0..99
let acc = 0;      // body number, reduced mod 97 whenever it passes 1e12
let dirty = 0;    // any byte seen since the last LF (unterminated last line)

let i = 0;
while (i < n) {
  let c = buf[i];
  if (c === 10) { // LF: answer this line
    if (o + 11 > out.length) {
      const grown = Buffer.allocUnsafe(out.length * 2);
      out.copy(grown, 0, 0, o);
      out = grown;
    }
    if (lead === 2) {
      out[o++] = cc0;
      out[o++] = cc1;
    } else {
      out[o++] = 88; // X
      out[o++] = 88; // X
    }
    out[o++] = 32; // space
    if (!bad && len >= 15 && len <= 34 &&
        ((((acc % 97) * 100 + v0) * 100 + v1) * 100 + chk) % 97 === 1) {
      out[o++] = 86; // V
      out[o++] = 65; // A
      out[o++] = 76; // L
      out[o++] = 73; // I
      out[o++] = 68; // D
    } else {
      out[o++] = 73; // I
      out[o++] = 78; // N
      out[o++] = 86; // V
      out[o++] = 65; // A
      out[o++] = 76; // L
      out[o++] = 73; // I
      out[o++] = 68; // D
    }
    out[o++] = 10; // LF
    len = 0; bad = 0; lead = 0; v0 = 0; v1 = 0; chk = 0; acc = 0; dirty = 0;
    i++;
    continue;
  }
  dirty = 1;
  if (c === 32) { i++; continue; } // space: stripped

  if (len >= 4) {
    const v = VAL[c];
    if (v >= 0) acc = acc * MUL[c] + v;
    else bad = 1;
    if (acc > 1e12) acc %= 97;
    len++;
  } else if (c >= 97 && c <= 122) {
    c -= 32; // a-z -> A-Z, for the first four characters only
    if (len >= 2) {
      bad = 1; // a letter in the check digits
      len++;
    } else {
      if (len === 0) { cc0 = c; v0 = c - 55; } else { cc1 = c; v1 = c - 55; }
      lead++;
      len++;
    }
  } else if (len >= 2) {
    if (c >= 48 && c <= 57) {
      chk = chk * 10 + (c - 48);
      len++;
    } else {
      bad = 1;
      len++;
    }
  } else if (c >= 65 && c <= 90) {
    if (len === 0) { cc0 = c; v0 = c - 55; } else { cc1 = c; v1 = c - 55; }
    lead++;
    len++;
  } else {
    bad = 1;
    len++;
  }

  if (bad || len === 35) {
    // Answer is INVALID whatever follows; jump straight to the LF.
    const nl = buf.indexOf(10, i);
    if (nl === -1) { i = n; break; }
    i = nl;
    continue;
  }
  i++;
}

// A last line with no LF (the tests always end with one) still gets an answer.
if (dirty) {
  if (o + 11 > out.length) {
    const grown = Buffer.allocUnsafe(out.length * 2 + 11);
    out.copy(grown, 0, 0, o);
    out = grown;
  }
  if (lead === 2) { out[o++] = cc0; out[o++] = cc1; }
  else { out[o++] = 88; out[o++] = 88; }
  out[o++] = 32;
  if (!bad && len >= 15 && len <= 34 &&
      ((((acc % 97) * 100 + v0) * 100 + v1) * 100 + chk) % 97 === 1) {
    out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73; out[o++] = 68;
  } else {
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68;
  }
  out[o++] = 10;
}

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, id + '.out'), out.subarray(0, o));
