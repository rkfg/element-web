/*
 * Copyright 2026 Element Creations Ltd.
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import { describe, expect, it } from "vitest";

import { type CustomEmojiItem } from "../customisations/CustomEmoji";
import { sortCustomEmojiItems } from "./CustomEmojiStore";

function item(shortcode: string): CustomEmojiItem {
    return { shortcode, url: `mxc://example.org/${shortcode}` };
}

describe("sortCustomEmojiItems", () => {
    it("sorts alphabetically when nothing was uploaded this session", () => {
        const sorted = sortCustomEmojiItems([item("delta"), item("alpha"), item("charlie")], []);
        expect(sorted.map((i) => i.shortcode)).toEqual(["alpha", "charlie", "delta"]);
    });

    it("puts session uploads first, most recent first, then alphabetical", () => {
        const sorted = sortCustomEmojiItems(
            [item("zeta"), item("alpha"), item("charlie"), item("delta")],
            ["zeta", "alpha"],
        );
        expect(sorted.map((i) => i.shortcode)).toEqual(["alpha", "zeta", "charlie", "delta"]);
    });

    it("does not mutate the input array", () => {
        const items = [item("delta"), item("alpha")];
        sortCustomEmojiItems(items, []);
        expect(items.map((i) => i.shortcode)).toEqual(["delta", "alpha"]);
    });
});