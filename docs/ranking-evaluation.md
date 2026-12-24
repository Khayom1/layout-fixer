# Conservative offline candidate ranking

Layout ranking is a separate optional suggestion interface, not AUTO detection,
the legacy formatter, or the lossless LF-TJ1 codec. It uses the factual Windows
physical profiles already implemented by Layout Fixer. The source text remains
unchanged; a separate candidate carries a target profile, possible source
profiles and count of matching words. Only a single complete compact-lexicon
match is recommended. Ties abstain.

The input guard deliberately errs on the side of preserving the draft. It only
allows a short single-script Latin/Cyrillic passage; digits, domain-like tokens,
URLs, email, code delimiters, unsupported scripts, controls, mixed scripts,
one-word or repeated-word-only samples are excluded before conversion. If any
original word is recognized, there is no suggestion. Unresolved Caps Lock glyphs
also prevent a candidate. This is not a comprehensive classifier for all
identifiers or code: nothing is automatically replaced, even for an eligible
candidate.

## Fixed synthetic regression corpus

A compact original list of ordinary English, Russian and Tajik words supplies
lexical evidence; there is no external corpus, protected text, provider or
runtime network. The 36 target-labelled examples are independently authored short phrases,
including 29 inputs that actually differ from their expected text and seven
identity controls (four Russian, three Tajik). They include deliberately
out-of-vocabulary words. The 19 separate negative examples include readable
text, URLs, mail, code, IDs and mixed scripts. This fixed test set is neither
held-out natural language nor a representative production sample.

| Target | Correct suggestions | Actually changed inputs | Coverage |
|---|---:|---:|---:|
| English | 12 | 12 | 100% |
| Russian | 5 | 8 | 62.5% |
| Tajik | 3 | 9 | 33.3% |
| Total | 20 | 29 | 69.0% |

All 20 emitted suggestions matched the expected target and exact text; nine
changed inputs, all seven identity controls and all 19 negative controls
abstained. This is 20/20 precision only **on this synthetic fixture**.
Stronger evidence requires a separately sourced,
licensed held-out corpus of genuine mixed-input and wrong-layout examples,
stratified by locale and source keyboard, before claiming a quality target.
The result format intentionally uses matched-word evidence rather than an
invented probability.

```bash
python3 -m unittest discover -s tests -p test_layout_ranker.py -v
node --test tests/layout-ranking-parity.test.cjs
```

Python and JavaScript must agree exactly on all 55 fixture outcomes. The
JavaScript factory accepts the same built-in shared profile converter and
lexicon; it does not currently load in the web editor.
