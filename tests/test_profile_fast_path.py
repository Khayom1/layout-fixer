"""Independent physical-key oracle for compiled sparse/dense Python paths."""
import random
import unittest
from layout_profiles import convert_profile,create_profile_converter,load_profiles
STATES={"off":("base","shift"),"on":("caps","capsShift"),"unknown":("base","shift","caps","capsShift")}
BUILTIN=load_profiles()
def expected(text,profiles,source,target,caps):
    table={}
    for state in STATES[caps]:
        for a,b in zip(profiles[source]["states"][state],profiles[target]["states"][state]):
            table.setdefault(a,set()).add(b)
    out=[];ambiguous=0
    for glyph in text:
        candidates=table.get(glyph,set())
        if len(candidates)==1:out.append(next(iter(candidates)))
        else:
            out.append(glyph)
            ambiguous+=len(candidates)>1
    return {"text":"".join(out),"ambiguous":ambiguous}

def custom_data():
    states=STATES["unknown"]
    # 47 visible astral symbols, source repeated across modifier states.
    row="".join(chr(0x1F300+i) for i in range(47))
    source={"id":"astral-source","states":dict.fromkeys(states,row)}
    target={"id":"astral-target","states":{state:"".join(chr(0x4E00+100*i+j) for j in range(47))
             for i,state in enumerate(states)}}
    return {"version":1,"keys":BUILTIN["keys"],"profiles":[source,target]}

class ProfileFastPathTests(unittest.TestCase):
    def test_all_builtin_pairs_exact_sparse_dense_and_short(self):
        random.seed(8307)
        chars=list(dict.fromkeys("".join(row for p in BUILTIN["profiles"].values() for row in p["states"].values())+
                                 "🌍😀界\x00\r\n\u0304\ud800\udc00"))
        dense="".join(random.choices(chars,k=12000))
        sparse=("🌍界😀\x00\r\n"*300+"wso-=m")*4
        for source in BUILTIN["profiles"]:
            for target in BUILTIN["profiles"]:
                for caps in STATES:
                    for text in (dense[:80],dense,sparse):
                        with self.subTest(source=source,target=target,caps=caps,length=len(text)):
                            self.assertEqual(convert_profile(text,source,target,caps),expected(text,BUILTIN["profiles"],source,target,caps))

    def test_custom_astral_many_ambiguities_and_noop(self):
        data=custom_data()
        profiles={**BUILTIN["profiles"],**{row["id"]:row for row in data["profiles"]}}
        converter=create_profile_converter(data)
        row=data["profiles"][0]["states"]["base"]
        for source,target in (("astral-source","astral-target"),("astral-target","astral-source"),
                              ("astral-source","astral-source"),("us","astral-target")):
            for caps in STATES:
                for text in (row*300,("🌍界\r\n"*120+row)*10,row[:8]+"\ud800\udc00"):
                    with self.subTest(source=source,target=target,caps=caps,length=len(text)):
                        self.assertEqual(converter(text,source,target,caps),expected(text,profiles,source,target,caps))

    def test_fast_sampling_does_not_skip_changes_in_unsampled_region(self):
        # Both inputs have zero effective glyphs in the three bounded samples.
        # A small hidden changed region uses sparse substitution, and a dense
        # hidden region exceeds the confirmation budget and takes dense fallback.
        for n in (256,6000):
            changed=("wso-=m"*1000)[:n]
            block="🌍"*2048+changed+"🌍"*(16384-2048-n)
            mid=len(block)//2
            sample=block[:1024]+block[mid:mid+1024]+block[-1024:]
            self.assertEqual(set(sample),{"🌍"})
            self.assertEqual(convert_profile(block,"us","tg","off"),expected(block,BUILTIN["profiles"],"us","tg","off"))
        # 4096 threshold and first/middle/last all differ.
        for size in (4095,4096,4097):
            text=("w🌍-"*size)[:size]
            self.assertEqual(convert_profile(text,"us","tg","unknown"),expected(text,BUILTIN["profiles"],"us","tg","unknown"))

    def test_noop_is_exact_and_ordinary_string_even_for_subclass(self):
        class Text(str):
            def count(self,*a,**k):raise AssertionError("unexpected subclass method")
            def translate(self,*a,**k):raise AssertionError("unexpected subclass method")
            def __str__(self):raise AssertionError("unexpected subclass method")
        value=Text("салом\r\n🌍\ud800")
        result=convert_profile(value,"tg","tg","unknown")
        self.assertIs(type(result["text"]),str)
        self.assertEqual(result,{"text":"салом\r\n🌍\ud800","ambiguous":0})
        # Other mappings must not dispatch user-overridden count/translate methods either.
        self.assertEqual(convert_profile(Text("wso-=m"),"us","tg","unknown"),expected("wso-=m",BUILTIN["profiles"],"us","tg","unknown"))
