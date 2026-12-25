"""Conservative, explicit offline keyboard-layout suggestions; never auto-apply."""
import argparse
from functools import lru_cache
import json
from pathlib import Path
import re
import sys

from layout_profiles import convert_profile

_IDS=("us","ru","tg")
_LETTERS=r"A-Za-zА-Яа-яЁёҒғӢӣҚқӮӯҲҳҶҷ"
_ALLOWED=re.compile(r"["+_LETTERS+r" .,!?'\t\r\n-]+")
_TOKEN=re.compile(r"["+_LETTERS+r"]+")
_LATIN=re.compile(r"[A-Za-z]")
_CYR=re.compile(r"[А-Яа-яЁёҒғӢӣҚқӮӯҲҳҶҷ]")
_DOMAIN=re.compile(r"[A-Za-z0-9-]+\.[A-Za-z]{2,}")
_MAX=4096


def _tokens(text):
    return [word.lower() for word in _TOKEN.findall(text)]


def _plain(text):
    # Reject rather than transform URLs, mail, numbers, code delimiters, IDs,
    # controls, unsupported scripts and mixed-script drafts. Periods inside
    # Latin words are excluded to avoid domain-like inputs.
    return bool(text and len(text)<=_MAX and _ALLOWED.fullmatch(text)
                and not _DOMAIN.search(text)
                and not (_LATIN.search(text) and _CYR.search(text)))


def _result(reason, candidates=None):
    return {"status":"abstain","reason":reason,"candidates":candidates or []}


@lru_cache(maxsize=1)
def _words():
    data=json.loads(Path(__file__).with_name("layout_ranker_lexicon.json").read_text(encoding="utf-8"))
    return {ident:frozenset(data["words"][ident]) for ident in _IDS}


def rank_layout(text,caps="unknown"):
    if not isinstance(text,str):
        raise TypeError("Expected text")
    if caps not in ("unknown","off","on"):
        raise ValueError("Invalid Caps Lock state")
    if not _plain(text):
        return _result("protected_or_unsupported")
    original=_tokens(text)
    if len(original)<2 or len(set(original))<2 or not re.search(r"[ \t\r\n]",text):
        return _result("insufficient_text")
    lexicon=_words()
    if any(word in lexicon[ident] for ident in _IDS for word in original):
        return _result("already_or_partly_readable")
    sources=("us",) if _LATIN.search(text) else ("ru","tg")
    groups={}
    for source in sources:
        for target in _IDS:
            if source==target:
                continue
            converted=convert_profile(text,source,target,caps)
            value=converted["text"]
            if value==text or converted["ambiguous"] or not _plain(value):
                continue
            words=_tokens(value)
            if len(words)<2 or len(set(words))<2 or not all(word in lexicon[target] for word in words):
                continue
            key=(target,value)
            if key not in groups:
                groups[key]={"target":target,"text":value,"source_profiles":[],"matched_words":len(words)}
            groups[key]["source_profiles"].append(source)
    candidates=sorted(groups.values(),key=lambda x:(-x["matched_words"],_IDS.index(x["target"]),x["text"]))
    if len(candidates)==1:
        return {"status":"suggestion","reason":"single_full_lexicon_match","candidates":candidates}
    return _result("ambiguous" if candidates else "no_full_lexicon_match",candidates)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--caps",choices=("unknown","off","on"),default="unknown")
    args=parser.parse_args()
    try:
        raw=sys.stdin.buffer.read(_MAX*4+1)
        if len(raw)>_MAX*4:
            parser.error("Input exceeds the 4096-character suggestion limit")
        result=rank_layout(raw.decode("utf-8",errors="strict"),args.caps)
    except UnicodeDecodeError:
        parser.error("Input must be valid UTF-8")
    print(json.dumps(result,ensure_ascii=False))


if __name__=="__main__":
    main()
