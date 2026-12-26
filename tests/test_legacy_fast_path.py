"""Independent per-token oracle exercises exact legacy and LF-TJ1 encode semantics."""
import itertools
import random
import unittest
from unittest.mock import patch
import layout_fixer as fixer

PAIR = {
    "е\u0308": "ё", "Е\u0308": "Ё",
    "и\u0306": "й", "И\u0306": "Й",
    "и\u0304": "ӣ", "И\u0304": "Ӣ",
    "у\u0304": "ӯ", "У\u0304": "Ӯ",
}

def oracle(text, direction):
    mapping = fixer.DIRECTIONS.get(direction, ("",{}))[1]
    if direction == "5":
        table = dict(fixer.TJ_TO_EN)
        table["Ё"] = "~~"
        literals = {key for key in table.values() if len(key) == 1} | {"~"}
        return "LF-TJ1:" + "".join(table[char] if char in table else "~!" + char
                                    if char in literals else char for char in text)
    index = 0
    output = []
    while index < len(text):
        pair = text[index:index+2]
        if direction == "4" and len(pair)==2 and pair in mapping:
            output.append(mapping[pair])
            index += 2
        elif direction in ("1","3") and pair in PAIR:
            output.append(mapping.get(PAIR[pair],pair))
            index += 2
        else:
            char = text[index]
            output.append(mapping.get(char,char))
            index += 1
    return "".join(output)

class LegacyFastPathTests(unittest.TestCase):
    def test_every_ordered_pair_plus_unmapped_controls_and_marks(self):
        alphabet = sorted({c for table in (fixer.RU_TO_EN,fixer.TJ_TO_EN,fixer.EN_TO_RU,fixer.EN_TO_TJ)
                           for key in table for c in key} |
                           set("\x00\r\n\t\u0304\u0306\u0308\ufeff\ud800\udfff😀界~!"))
        for a,b in itertools.product(alphabet, repeat=2):
            value=a+b
            for direction in ("1","2","3","4","5"):
                if fixer.convert(value,direction)!=oracle(value,direction):
                    self.fail(f"Pair {value!r}, mode {direction} differs")
    def test_seeded_mixed_unicode_and_escape_overlap(self):
        alphabet = list(fixer.TJ_TO_EN) + list("~!gqjQG [{xyz\n\r\x00") + list(PAIR) + ["😀","界","\ud800","\udfff","\ufeff"]
        rng=random.Random(217)
        cases=["~~~g", "~~~G~q~~q~J", "~g~\u0304q~~", "и\u0304и\u0306у\u0304Е\u0308", ""]
        cases += ["".join(rng.choices(alphabet,k=rng.randrange(1,1024))) for _ in range(120)]
        for value in cases:
            for direction in ("1","2","3","4","5"):
                self.assertEqual(fixer.convert(value,direction),oracle(value,direction))
    def test_unsupported_russian_pairs_not_partially_converted(self):
        self.assertEqual(fixer.convert("и\u0304у\u0304","1"),"и\u0304у\u0304")
        self.assertEqual(fixer.convert("и\u0304у\u0304","3"),"~i~u")
    def test_mutated_exported_table_uses_legacy_precedence(self):
        with patch.dict(fixer.EN_TO_TJ,{"~g":"a","a":"x"}):
            self.assertEqual(fixer.convert("~ga","4"),"ax")
        self.assertEqual(fixer.convert("~ga","4"),"ғф")
    def test_equal_mapping_subclass_retains_custom_lookup(self):
        class Custom(dict):
            def get(self, key, default=None):
                return "custom" if key == "a" else super().get(key, default)
            def __getitem__(self, key):
                return "custom" if key == "~g" else super().__getitem__(key)
        with patch.dict(fixer.DIRECTIONS, {"2": ("", Custom(fixer.EN_TO_RU)),
                                           "4": ("", Custom(fixer.EN_TO_TJ))}):
            self.assertEqual(fixer.convert("a", "2"), "custom")
            self.assertEqual(fixer.convert("~g", "4"), "custom")

    def test_subclass_and_nonexact_string_behavior(self):
        class Custom(str):
            def __iter__(self):
                return iter("g~")
        t=Custom("XYZ")
        self.assertEqual(fixer.convert(t,"2"),"пЁ")
        self.assertEqual(fixer.convert(t,"5"),"LF-TJ1:~!g~!~")
        self.assertEqual(fixer.convert(t,"4"),oracle(t,"4"))
