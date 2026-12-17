/*
 * Copyright 2026 Element Creations Ltd.
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

// @vitest-environment happy-dom

import React from "react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "test-utils-rtl";
import userEvent from "@testing-library/user-event";

import CustomEmojiUserSettingsTab from "./CustomEmojiUserSettingsTab";

const storeMock = vi.hoisted(() => ({
    addListener: vi.fn(),
    removeListener: vi.fn(),
    getUserEmojiItems: vi.fn(() => [] as { shortcode: string; url: string; body?: string }[]),
    getUserEmojiPackImages: vi.fn(() => ({})),
    getSharedEmojiPacks: vi.fn(() => []),
    saveUserEmojiPack: vi.fn(async () => {}),
}));

vi.mock("../../../../../stores/CustomEmojiStore", () => ({
    customEmojiStore: storeMock,
}));

vi.mock("../../../../../customisations/Media", () => ({
    mediaFromMxc: () => ({ srcHttp: "https://example.org/media" }),
}));

describe("<CustomEmojiUserSettingsTab />", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        storeMock.getUserEmojiItems.mockReturnValue([]);
        storeMock.getUserEmojiPackImages.mockReturnValue({});
        storeMock.getSharedEmojiPacks.mockReturnValue([]);
    });

    it("renders empty states when there are no custom emoji", () => {
        render(<CustomEmojiUserSettingsTab />);

        expect(screen.getByText("You have no custom emoji yet.")).toBeInTheDocument();
        expect(screen.getByText("No room or global emoji packs are configured.")).toBeInTheDocument();
    });

    it("lists the user's custom emoji with shortcode and display name", () => {
        storeMock.getUserEmojiItems.mockReturnValue([
            { shortcode: "blobcat", url: "mxc://example.org/blobcat", body: "Blob" },
        ]);

        render(<CustomEmojiUserSettingsTab />);

        expect(screen.getByText(":blobcat:")).toBeInTheDocument();
        expect(screen.getByText("Blob")).toBeInTheDocument();
    });

    it("saves a removal only after confirming delete", async () => {
        storeMock.getUserEmojiItems.mockReturnValue([
            { shortcode: "blobcat", url: "mxc://example.org/blobcat" },
        ]);
        storeMock.getUserEmojiPackImages.mockReturnValue({
            blobcat: { url: "mxc://example.org/blobcat" },
        });

        render(<CustomEmojiUserSettingsTab />);

        await userEvent.click(screen.getByRole("button", { name: "Delete" }));
        expect(storeMock.saveUserEmojiPack).not.toHaveBeenCalled();

        await userEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
        expect(storeMock.saveUserEmojiPack).toHaveBeenCalledWith({});
    });
});