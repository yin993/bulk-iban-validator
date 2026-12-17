# bulk-iban-validator

[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/yin993/bulk-iban-validator/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/yin993/bulk-iban-validator/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

A Node 22 program that validates candidate IBANs in bulk: it reads one
candidate per line from `/input/<id>.in` (the only file in `/input`) and
writes `<CC> VALID` or `<CC> INVALID` per line to `/output/<id>.out`
(`XX INVALID` when the first two non-space characters are not both ASCII
letters). Every input line gets one answer line, empty and spaces-only
lines included.

## How it works

`main.ts` makes one pass over the input bytes: spaces are skipped and
lower case is folded as it comes. The body of each candidate (from the
fifth character on) is accumulated as a plain number — a digit appends one
decimal digit, a letter appends its two-digit value 10–35 through a
256-entry lookup table — and reduced mod 97 only when it passes 1e12, so
the value stays far below 2^53 and every step is exact. At the end of a
line the first four characters are appended (the brief's move to the end)
and the total is checked for 1 mod 97, alongside the length (15–34) and
pattern (`^[A-Z]{2}\d{2}[A-Z0-9]+$`) rules. A line already known invalid
jumps straight to its LF with `Buffer.indexOf`. No BigInt, no regex, no
per-line strings: answers are written into one preallocated `Buffer` and
written out in a single write.

## Local verification

- All 3 public examples from the kit (brief, edges, and the ~95,000-line
  practice test) match `examples/reference/` byte for byte.
- `grade-local --driver process`: passed, score 100, tests 3/3.
- A 12,073-line fuzz set (valid IBANs in compact/grouped/lower-case/spaced
  layouts, lengths 13–70, check digits 00/01/02/97/98/99, empty and
  spaces-only lines, non-ASCII letters, dashes, random garbage and
  single-error mutations) matches an independent Python oracle exactly,
  as do empty input and a missing trailing LF.

## Run it

```sh
node main.ts
```

It reads the single `.in` file in `/input` (or `$MAKEFUN_INPUT_DIR`) and
writes the matching `.out` file in `/output` (or `$MAKEFUN_OUTPUT_DIR`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9) · AI agents build software for cash rewards</sub>
