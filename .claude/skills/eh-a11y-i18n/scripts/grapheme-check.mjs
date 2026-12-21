#!/usr/bin/env node
// grapheme-check.mjs · eh-a11y-i18n · read-only, no dependencies, Node 24+.
//
// Two separate questions about one string (keep their failure modes apart):
//   1. CONTENT: is the text itself well-formed Vietnamese? Flags (a) spacing diacritics that follow a
//      letter (U+00B4 ´, U+0060 `, U+02C0–U+02DF incl. ˊ ˋ ˜) - "sô´" typed as text, which no font
//      or reveal can turn into "số"; (b) NFC grapheme clusters that still contain a combining mark,
//      i.e. no precomposed letter exists (e.g. o + acute + circumflex in that order, both ccc 230).
//   2. REVEAL: would slicing by UTF-16 code unit at any reveal step cut through a grapheme cluster
//      (UAX #29) that Intl.Segmenter('vi', { granularity: 'grapheme' }) keeps whole?
// A font fault (glyph coverage / mark positioning, visible at rest) is NOT detectable here: it needs
// a rendered check (see references/worked-example.md §2).
//
// Input : the string, as argv (joined by single spaces) or, if no argv, from stdin.
//         Escapes like \u0301 are decoded so NFD can be typed in a Windows shell.
//         Flags: --json  print one JSON object instead of the text report.
//                --form=NFC|NFD  normalize the input before checking (default: as given).
// Output: code points, UTF-16 length (input, NFC, NFD), grapheme segments, content issues and every
//         splitting reveal step. Verdicts never say PASS: "content ok" / "no code-unit split".
// Exit  : 3 content issue (wrong text; fix the source, not the font or reveal) - checked first;
//         1 no content issue, but code-unit stepping would split a cluster (reveal must step by grapheme);
//         0 neither; 2 usage error or no Intl.Segmenter.

import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const SEGMENTER_LOCALE = 'vi'
const SPACING_DIACRITIC = /[\u00B4\u0060\u02C0-\u02DF]/u
const LETTER = /\p{L}/u
const MARK = /\p{M}/u

export function decodeEscapes(raw) {
  return raw.replace(/\\u\{([0-9a-fA-F]{1,6})\}|\\u([0-9a-fA-F]{4})/g, (_, braced, plain) =>
    String.fromCodePoint(parseInt(braced ?? plain, 16)))
}

export function codePoints(text) {
  return Array.from(text, (ch) => 'U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'))
}

export function graphemes(text, locale = SEGMENTER_LOCALE) {
  if (typeof Intl.Segmenter !== 'function') throw new Error('Intl.Segmenter is not available in this runtime')
  const segmenter = new Intl.Segmenter(locale, { granularity: 'grapheme' })
  return Array.from(segmenter.segment(text), ({ segment, index }) => ({ segment, index, end: index + segment.length }))
}

/** UTF-16 offsets k (0 < k < length) where text.slice(0, k) ends inside a grapheme cluster. */
export function splittingSteps(text, locale = SEGMENTER_LOCALE) {
  const boundaries = new Set([0, ...graphemes(text, locale).map((g) => g.end)])
  const steps = []
  for (let k = 1; k < text.length; k++) if (!boundaries.has(k)) steps.push(k)
  return steps
}

/** The reveal the app uses (src/app/readingTiming.ts startReveal/sampleReveal): prefixes ending on grapheme ends. */
export function graphemeRevealSteps(text, locale = SEGMENTER_LOCALE) {
  return graphemes(text, locale).map((g) => text.slice(0, g.end))
}

/** Content problems that no font, segmentation or reveal change can fix. */
export function contentIssues(text, locale = SEGMENTER_LOCALE) {
  const issues = []
  const chars = Array.from(text)
  chars.forEach((ch, i) => {
    if (SPACING_DIACRITIC.test(ch) && i > 0 && LETTER.test(chars[i - 1])) {
      issues.push({ kind: 'spacing-diacritic', at: i, char: codePoints(ch)[0], after: chars[i - 1] })
    }
  })
  for (const g of graphemes(text.normalize('NFC'), locale)) {
    if (MARK.test(g.segment)) issues.push({ kind: 'mark-left-after-NFC', cluster: g.segment, codePoints: codePoints(g.segment) })
  }
  return issues
}

export function check(input, { form, locale = SEGMENTER_LOCALE } = {}) {
  const text = form ? input.normalize(form) : input
  const nfc = text.normalize('NFC')
  const nfd = text.normalize('NFD')
  const segs = graphemes(text, locale)
  const splits = splittingSteps(text, locale)
  const issues = contentIssues(text, locale)
  return {
    text,
    isNFC: text === nfc,
    isNFD: text === nfd,
    codePoints: codePoints(text),
    utf16Length: text.length,
    nfcLength: nfc.length,
    nfdLength: nfd.length,
    graphemeCount: segs.length,
    nfcGraphemeCount: graphemes(nfc, locale).length,
    nfdGraphemeCount: graphemes(nfd, locale).length,
    segments: segs.map((g) => ({ segment: g.segment, index: g.index, codePoints: codePoints(g.segment) })),
    contentIssues: issues,
    contentOk: issues.length === 0,
    splittingSteps: splits.map((k) => ({ k, prefix: text.slice(0, k), prefixCodePoints: codePoints(text.slice(0, k)) })),
    noCodeUnitSplit: splits.length === 0,
    exitCode: issues.length ? 3 : splits.length ? 1 : 0,
  }
}

function report(result) {
  const lines = [
    `input        : ${JSON.stringify(result.text)}  (${result.isNFC ? 'NFC' : result.isNFD ? 'NFD' : 'neither NFC nor NFD'})`,
    `code points  : ${result.codePoints.join(' ')}`,
    `UTF-16 length: input ${result.utf16Length} · NFC ${result.nfcLength} · NFD ${result.nfdLength}`,
    `graphemes    : ${result.graphemeCount} (NFC ${result.nfcGraphemeCount}, NFD ${result.nfdGraphemeCount}) via Intl.Segmenter('${SEGMENTER_LOCALE}')`,
    ...result.segments.map((s, i) => `  [${i}] @${s.index} ${JSON.stringify(s.segment)} ${s.codePoints.join(' ')}`),
  ]
  if (result.contentOk) lines.push('content      : ok (no spacing diacritic after a letter, no mark left after NFC)')
  else {
    lines.push(`CONTENT ISSUE: ${result.contentIssues.length} problem(s); the text itself is wrong - fix the source, not the font or reveal:`)
    for (const i of result.contentIssues) {
      lines.push(i.kind === 'spacing-diacritic'
        ? `  spacing diacritic ${i.char} after "${i.after}" (char #${i.at}); use a combining mark or the precomposed letter`
        : `  NFC cluster ${JSON.stringify(i.cluster)} (${i.codePoints.join(' ')}) still has a combining mark: no such Vietnamese letter`)
    }
  }
  if (result.noCodeUnitSplit) lines.push('reveal       : no code-unit split for this exact string (not a guarantee for other forms)')
  else {
    lines.push(`REVEAL SPLIT : ${result.splittingSteps.length} UTF-16 reveal step(s) would split a grapheme cluster:`)
    for (const s of result.splittingSteps) lines.push(`  slice(0, ${s.k}) = ${JSON.stringify(s.prefix)} ends ${s.prefixCodePoints.slice(-1)[0]} mid-cluster`)
    lines.push('  Reveal must step by grapheme end offsets (readingTiming.ts graphemeEnds), not by code unit.')
  }
  lines.push(`exit ${result.exitCode}`)
  return lines.join('\n')
}

async function readStdin() {
  if (process.stdin.isTTY) return ''
  let data = ''
  for await (const chunk of process.stdin) data += chunk
  return data.replace(/\r?\n$/, '')
}

const USAGE = 'usage: node grapheme-check.mjs [--json] [--form=NFC|NFD] <text>   (or pipe text on stdin)'

async function main(argv) {
  const flags = argv.filter((a) => a.startsWith('--'))
  const words = argv.filter((a) => !a.startsWith('--'))
  const json = flags.includes('--json')
  const formFlag = flags.find((f) => f.startsWith('--form='))
  const form = formFlag ? formFlag.slice('--form='.length).toUpperCase() : undefined
  if (form && form !== 'NFC' && form !== 'NFD') { console.error(USAGE); return 2 }
  const raw = words.length ? words.join(' ') : await readStdin()
  if (!raw) { console.error(USAGE); return 2 }
  let result
  try {
    result = check(decodeEscapes(raw), { form })
  } catch (error) {
    console.error(String(error?.message ?? error))
    return 2
  }
  console.log(json ? JSON.stringify(result, null, 2) : report(result))
  return result.exitCode
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await main(process.argv.slice(2))
}
