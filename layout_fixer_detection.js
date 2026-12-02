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
    function detect(text) {
        const value = String(text ?? "");
        const hasLatin = /[a-z]/i.test(value);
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

    return { detect };
});
