/*
 * Copyright 2026 Element Creations Ltd.
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

// @vitest-environment happy-dom

import React from "react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "test-utils-rtl";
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

const uploadMock = vi.hoisted(() =>
    vi.fn(async (file: File) => ({ content_uri: `mxc://example.org/${file.name}` })),
);

vi.mock("../../../../../stores/CustomEmojiStore", async (importOriginal) => {
    const actual = await importOriginal<typeof import("../../../../../stores/CustomEmojiStore")>();
    return {
        ...actual,
        customEmojiStore: storeMock,
    };
});

vi.mock("../../../../../MatrixClientPeg", () => ({
    MatrixClientPeg: { safeGet: () => ({ uploadContent: uploadMock }) },
}));

vi.mock("../../../../../customisations/Media", () => ({
    mediaFromMxc: () => ({ srcHttp: "https://example.org/media" }),
}));

function imageFile(name: string): File {
    return new File(["x"], name, { type: "image/png" });
}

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

    it("uploads several files deriving lowercased shortcode from file names", async () => {
        const { container } = render(<CustomEmojiUserSettingsTab />);

        // Choosing files uploads immediately; no confirm button in between
        await userEvent.upload(container.querySelector('input[type="file"]')!, [
            imageFile("Cool Cat.PNG"),
            imageFile("party parrot.gif"),
        ]);

        await waitFor(() => expect(storeMock.saveUserEmojiPack).toHaveBeenCalled());
        expect(storeMock.saveUserEmojiPack).toHaveBeenCalledWith({
            cool_cat: {
                url: "mxc://example.org/Cool Cat.PNG",
                body: "Cool Cat",
                usage: ["emoticon"],
            },
            party_parrot: {
                url: "mxc://example.org/party parrot.gif",
                body: "party parrot",
                usage: ["emoticon"],
            },
        });
    });

    it("skips files whose shortcode already exists in the pack", async () => {
        storeMock.getUserEmojiPackImages.mockReturnValue({
            cool_cat: { url: "mxc://example.org/old" },
        });

        const { container } = render(<CustomEmojiUserSettingsTab />);

        await userEvent.upload(container.querySelector('input[type="file"]')!, [
            imageFile("cool cat.png"),
            imageFile("New One.png"),
        ]);

        await waitFor(() => expect(storeMock.saveUserEmojiPack).toHaveBeenCalled());
        expect(uploadMock).toHaveBeenCalledTimes(1);
        expect(storeMock.saveUserEmojiPack).toHaveBeenCalledWith({
            cool_cat: { url: "mxc://example.org/old" },
            new_one: {
                url: "mxc://example.org/New One.png",
                body: "New One",
                usage: ["emoticon"],
            },
        });
        expect(screen.getByText("Skipped existing shortcodes: cool_cat")).toBeInTheDocument();
    });

    it("shows uploads on top while open and alphabetically after remount", async () => {
        storeMock.getUserEmojiItems.mockReturnValue([
            { shortcode: "alpha", url: "mxc://example.org/alpha" },
            { shortcode: "zeta", url: "mxc://example.org/zeta" },
        ]);

        const rowShortcodes = (root: HTMLElement): string[] =>
            Array.from(root.querySelectorAll(".mx_CustomEmojiTab_row")).map(
                (row) => row.querySelector(".mx_CustomEmojiTab_shortcode")?.textContent ?? "",
            );

        const first = render(<CustomEmojiUserSettingsTab />);
        await userEvent.upload(first.container.querySelector('input[type="file"]')!, [
            imageFile("zeta.png"),
        ]);
        await waitFor(() => expect(storeMock.saveUserEmojiPack).toHaveBeenCalled());
        expect(rowShortcodes(first.container)[0]).toEqual(":zeta:");
        first.unmount();

        // A fresh mount has no upload memory: back to alphabetical order
        const second = render(<CustomEmojiUserSettingsTab />);
        expect(rowShortcodes(second.container)[0]).toEqual(":alpha:");
    });

    it("reverts the delete confirmation after the timeout", () => {
        vi.useFakeTimers();
        try {
            storeMock.getUserEmojiItems.mockReturnValue([
                { shortcode: "blobcat", url: "mxc://example.org/blobcat" },
            ]);
            storeMock.getUserEmojiPackImages.mockReturnValue({
                blobcat: { url: "mxc://example.org/blobcat" },
            });
            render(<CustomEmojiUserSettingsTab />);

            fireEvent.click(screen.getByRole("button", { name: "Delete" }));
            expect(screen.getByRole("button", { name: "Confirm delete" })).toBeInTheDocument();

            act(() => {
                vi.advanceTimersByTime(5000);
            });
            expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
        } finally {
            vi.useRealTimers();
        }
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