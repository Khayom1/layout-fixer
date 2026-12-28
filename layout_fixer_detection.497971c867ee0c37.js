"use strict";

(function attachLayoutFixerDetection(root, factory) {
    const api = factory();
    if (typeof module !== "undefined" && module.exports) {
        module.exports = api;
    }
    if (root) {
        root.LayoutFixerDetection = api;
    }
})(typeof window !== "undefined" ? window : null, function createLayoutFixerDetection() {
    // Match only the supported keyboard letters. Whole-text NFC would change
    // unrelated letters, marks, and the spelling saved in the editor.
    const canonicalPairs = {
        "е\u0308": "ё", "Е\u0308": "Ё", "и\u0306": "й", "И\u0306": "Й",
        "и\u0304": "ӣ", "И\u0304": "Ӣ", "у\u0304": "ӯ", "У\u0304": "Ӯ",
    };
    const pairPattern = new RegExp("(" + Object.keys(canonicalPairs).join("|") + ")", "gu");

    function convertCyrillic(text, mapping) {
        return text.split(pairPattern).map((part, index) => index % 2
            ? (mapping[canonicalPairs[part]] ?? part)
            : Array.from(part, char => mapping[char] ?? char).join("")).join("");
    }

    function detect(text) {
        const value = String(text ?? "").replace(pairPattern, pair => canonicalPairs[pair]);
        const hasLatin = /[A-Za-z\u0130\u212A]/.test(value);
        const hasTajik = /[ғӣқӯҳҷҒӢҚӮҲҶ]/.test(value);
        const hasRussian = /[а-яёА-ЯЁ]/.test(value);

        if (hasLatin) {
            return {
                direction: null,
                kind: hasTajik || hasRussian ? "mixed" : "latin"
            };
        }
        if (hasTajik) return { direction: "tgEn", kind: "tajik" };
        if (hasRussian) return { direction: "ruEn", kind: "russian" };
        return { direction: null, kind: "unsupported" };
    }

    return { detect, convertCyrillic };
});
