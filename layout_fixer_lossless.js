"use strict";

(function attachLayoutFixerLossless(root, factory) {
    const api = factory();
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    if (root) root.LayoutFixerLossless = api;
})(typeof window !== "undefined" ? window : null, function createLayoutFixerLossless() {
    const HEADER = "LF-TJ1:";

    // Use the editor's existing Tajik map. Only the Ё token is changed in the
    // explicitly versioned format. This module is not an automatic detector.
    function createTajikCodec(mapping) {
        const forward = new Map(Object.entries(mapping));
        if (forward.get("Ё") !== "~") throw new TypeError("Expected the legacy Tajik mapping.");
        forward.set("Ё", "~~");
        const reverse = new Map();
        for (const [letter, token] of forward) {
            if (Array.from(letter).length !== 1 ||
                !/^(?:[!-}]|~[A-Za-z~])$/.test(token) ||
                reverse.has(token)) throw new TypeError("Invalid lossless Tajik mapping.");
            reverse.set(token, letter);
        }

        function encode(text) {
            const output = [HEADER];
            for (const char of text) {
                if (forward.has(char)) output.push(forward.get(char));
                else if (char === "~" || reverse.has(char)) output.push("~!" + char);
                else output.push(char);
            }
            return output.join("");
        }

        function decode(text) {
            if (!text.startsWith(HEADER)) throw new Error("Expected an explicit LF-TJ1: prefix.");
            const output = [];
            const chars = text.slice(HEADER.length)[Symbol.iterator]();
            for (const char of chars) {
                if (char !== "~") {
                    output.push(reverse.get(char) ?? char);
                    continue;
                }
                const suffix = chars.next();
                if (!suffix.done && suffix.value === "!") {
                    const literal = chars.next();
                    if (literal.done) throw new Error("Incomplete LF-TJ1 literal escape.");
                    output.push(literal.value);
                } else {
                    const pair = "~" + suffix.value;
                    if (suffix.done || !reverse.has(pair)) throw new Error("Invalid LF-TJ1 escape.");
                    output.push(reverse.get(pair));
                }
            }
            return output.join("");
        }

        return { encode, decode };
    }

    return { HEADER, createTajikCodec };
});
