"""Independent byte-budget and escape grammar oracle for long LF-TJ1 documents."""
import itertools
import random
import unittest
from layout_fixer import decode_lossless_tajik, TJ_TO_EN

TABLE = {value: key for key, value in {**TJ_TO_EN, "Ё": "~~"}.items()}

def oracle(value, budget=None):
    if not value.startswith("LF-TJ1:"):
        raise ValueError("Expected an explicit LF-TJ1: prefix.")
    index = 7
    output = []
    used = 0
    while index < len(value):
        char = value[index]
        index += 1
        if char == "~":
            if value[index:index+1] == "!":
                index += 1
                if index == len(value):
                    raise ValueError("Incomplete LF-TJ1 literal escape.")
                char = value[index]
                index += 1
            else:
                token = char + value[index:index+1]
                if len(token) != 2 or token not in TABLE:
                    raise ValueError("Invalid LF-TJ1 escape.")
                char = TABLE[token]
                index += 1
        else:
            char = TABLE.get(char, char)
        if budget is not None:
            try:
                used += len(char.encode("utf-8"))
            except UnicodeEncodeError:
                raise ValueError("Invalid Unicode scalar.") from None
            if used > budget:
                raise ValueError("Decoded UTF-8 limit exceeded.")
        output.append(char)
    return "".join(output)

def outcome(fn, value, limit):
    try:
        return ("ok", fn(value, limit))
    except ValueError as error:
        return ("error", str(error))

def actual(value, limit):
    return decode_lossless_tajik(value, max_utf8_bytes=limit)

class LosslessRunDecoderTests(unittest.TestCase):
    def assert_exact(self, body, limits):
        value="LF-TJ1:"+body
        for limit in limits:
            self.assertEqual(outcome(actual,value,limit),outcome(oracle,value,limit),
                             (len(body),limit,repr(body[-12:])))

    def test_escape_grammar_at_every_block_edge(self):
        tails = list(TABLE) + ["~!~", "~!g", "~!😀", "~!\ud800", "~!", "~", "~_", "~!\n", "~!\x00"]
        for offset, tail in itertools.product((4094,4095,4096,4097,8191,8192),tails):
            self.assert_exact("a"*offset+tail+"界", (None,0,2*offset,2*offset+8))

    def test_budget_exact_and_one_below_with_mixed_widths(self):
        for unit in ("a", "界", "😀", "\ufeff\r\n\x00", "и\u0304", "~!g", "~~", "~g", "z界😀"):
            body=unit*513
            decoded=oracle("LF-TJ1:"+body)
            size=len(decoded.encode())
            self.assert_exact(body,(None,0,1,size-1,size,size+1))

    def test_first_error_order_preserved(self):
        for suffix in ("\ud800", "~!\udfff","~", "~!", "~_"):
            for pad in ("a"*4095, "😀"*4096, "a"*127):
                self.assert_exact(pad+suffix,(None,0,1,7000,16384,20000))
        self.assert_exact("界"*4095+"\ud800"+ "~_", (0,12284,12285,12286,None))
        self.assert_exact("界"*4095+"~_"+"\ud800", (0,12284,12285,12286,None))

    def test_seeded_mixed_ordinary_sparse_dense(self):
        rng=random.Random(804)
        units=list("aguQZ<>\r\n\x00界😀\ufeff") + ["~g","~!f","~~","~_","~!~","\udfff"]
        for _ in range(80):
            body="".join(rng.choices(units, k=rng.randrange(120,5000)))
            if rng.randrange(2): body="界"*4096+body
            self.assert_exact(body,(None,rng.randrange(0,20000)))

    def test_exact_subclass_slice_semantics(self):
        class Custom(str):
            def __getitem__(self, key):
                if isinstance(key,slice):
                    return "g"
                return super().__getitem__(key)
        self.assertEqual(decode_lossless_tajik(Custom("LF-TJ1:"+"a"*5000)), "п")
