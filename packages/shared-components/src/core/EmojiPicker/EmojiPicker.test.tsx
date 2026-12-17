/*
 * Copyright 2026 Element Creations Ltd.
 * Copyright 2023 The Matrix.org Foundation C.I.C.
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import React from "react";
import { DATA_BY_CATEGORY } from "@matrix-org/emojibase-bindings";
import userEvent from "@testing-library/user-event";
import { render, waitFor, screen } from "@test-utils";
import { describe, expect, it, vi } from "vitest";

import { EmojiPicker, filterEmojis } from "./EmojiPicker";

describe("EmojiPicker", function () {
    // Recent emojis as they would be provided by the app, most used first
    const RECENT_EMOJIS = ["😀", "🎉", "❤️"];

    // Helper to get the currently active emoji's text content from the grid
    const getActiveEmojiText = (container: HTMLElement): string =>
        container.querySelector('[role="gridcell"] [tabindex="0"]')?.textContent || "";

    it("should disable the recent category when no recent emojis", () => {
        render(<EmojiPicker onChoose={() => false} onFinished={vi.fn()} />);

        const recentTab = screen.getByRole("tab", { name: "🕒" });
        expect(recentTab).toBeDisabled();
    });

    it("should select the people category by default when no recent emojis", () => {
        render(<EmojiPicker onChoose={() => false} onFinished={vi.fn()} />);

        const peopleTab = screen.getByRole("tab", { name: "😀" });
        expect(peopleTab).toHaveAttribute("aria-selected", "true");
    });

    it("should enable and select the recent category when recent emojis are supplied", () => {
        render(<EmojiPicker onChoose={() => false} onFinished={vi.fn()} recentEmojis={RECENT_EMOJIS} />);

        const recentTab = screen.getByRole("tab", { name: "🕒" });
        expect(recentTab).toBeEnabled();
        expect(recentTab).toHaveAttribute("aria-selected", "true");
    });

    it("should record recent emoji when onChoose does not return false", async () => {
        const onChoose = vi.fn(() => true);
        const onRecordRecent = vi.fn();
        const { container } = render(
            <EmojiPicker onChoose={onChoose} onFinished={vi.fn()} onRecordRecent={onRecordRecent} />,
        );

        await waitFor(() => {
            expect(container.querySelector('[role="gridcell"]')).toBeInTheDocument();
        });

        await userEvent.click(container.querySelector('[role="gridcell"] [role="button"]')!);
        expect(onChoose).toHaveBeenCalledWith("😀");
        expect(onRecordRecent).toHaveBeenCalledWith("😀");
    });

    it("should not record recent emoji when onChoose returns false", async () => {
        const onRecordRecent = vi.fn();
        const { container } = render(
            <EmojiPicker onChoose={() => false} onFinished={vi.fn()} onRecordRecent={onRecordRecent} />,
        );

        await waitFor(() => {
            expect(container.querySelector('[role="gridcell"]')).toBeInTheDocument();
        });

        await userEvent.click(container.querySelector('[role="gridcell"] [role="button"]')!);
        expect(onRecordRecent).not.toHaveBeenCalled();
    });

    it("should not mangle default order after filtering", async () => {
        const { container } = render(<EmojiPicker onChoose={() => false} onFinished={vi.fn()} />);

        // Extract the list of emoji currently visible in the grid
        const getVisibleEmojis = (): string[] =>
            Array.from(container.querySelectorAll('[role="gridcell"]')).map((cell) => cell.textContent || "");

        await waitFor(() => {
            expect(container.querySelector('[role="gridcell"]')).toBeInTheDocument();
        });

        // Wait for the virtualized rows to settle (out-of-view categories drop
        // their transient initial rows once measured) before capturing.
        const beforeEmojis = getVisibleEmojis();

        const input = container.querySelector("input")!;

        // Apply a filter and assert that the visible emoji have changed
        await userEvent.type(input, "test");
        await waitFor(() => expect(getVisibleEmojis()).not.toEqual(beforeEmojis));

        // There may be different numbers of emoji before after since virtuoso may
        // end up rendering more or fewer off screen. Chop any excess off so that it's
        // just the *order* we're comparing.
        await userEvent.clear(input);
        await waitFor(() => {
            const afterEmojis = getVisibleEmojis();
            const length = Math.min(beforeEmojis.length, afterEmojis.length);
            expect(afterEmojis.slice(0, length)).toEqual(beforeEmojis.slice(0, length));
        });
    });

    it("should keep the filter applied when recentEmojis prop is changed", async () => {
        const { container, rerender } = render(
            <EmojiPicker onChoose={() => false} onFinished={vi.fn()} recentEmojis={[...RECENT_EMOJIS]} />,
        );

        const getVisibleEmojis = (): string[] =>
            Array.from(container.querySelectorAll('[role="gridcell"]')).map((cell) => cell.textContent || "");

        const input = container.querySelector("input")!;
        await userEvent.type(input, "wave");
        await waitFor(() => expect(getVisibleEmojis()).toContain("👋"));
        const filtered = getVisibleEmojis();

        // add another recently used emoji but it doesn't match the filter, so it should not change what's visible.
        rerender(<EmojiPicker onChoose={() => false} onFinished={vi.fn()} recentEmojis={["🦡", ...RECENT_EMOJIS]} />);

        expect(input).toHaveValue("wave");
        expect(getVisibleEmojis()).toEqual(filtered);
    });

    it("sort emojis by shortcode and size", function () {
        const sorted = filterEmojis(DATA_BY_CATEGORY.people, "heart");

        expect(sorted[0].shortcodes[0]).toEqual("heart");
        expect(sorted[1].shortcodes[0]).toEqual("heartbeat");
    });

    // Navigation is asserted against the rendered grid geometry (row/column of
    // the active cell) so the tests stay valid for any EMOJIS_PER_ROW.
    function gridHelpers(container: HTMLElement) {
        const activeCell = (): HTMLElement =>
            container.querySelector<HTMLElement>('[role="gridcell"] [tabindex="0"]')!;
        const text = (cell: HTMLElement): string => cell.textContent ?? "";
        // The active cell is the roving button inside the gridcell, which sits
        // inside the row div.
        const row = (cell: HTMLElement): HTMLElement => cell.parentElement!.parentElement!;
        const col = (cell: HTMLElement): number =>
            Array.from(row(cell).children).indexOf(cell.parentElement!);
        const inRow = (r: Element | null, c: number): string => {
            if (!r || r.children.length === 0) throw new Error("no row in that direction");
            return text(r.children[Math.min(c, r.children.length - 1)] as HTMLElement);
        };
        // Category header rows carry no roving buttons; vertical navigation
        // skips them, like the flat-index probe in the grid provider does.
        const dataRow = (start: Element | null, dir: 1 | -1): Element | null => {
            let r = start;
            while (r && r.querySelector('[role="button"]') === null) {
                r = dir === 1 ? r.nextElementSibling : r.previousElementSibling;
            }
            return r;
        };
        const down = (cell: HTMLElement): string => {
            const r = dataRow(row(cell).nextElementSibling, 1);
            return r ? inRow(r, col(cell)) : text(cell);
        };
        const up = (cell: HTMLElement): string => {
            const r = dataRow(row(cell).previousElementSibling, -1);
            return r ? inRow(r, col(cell)) : text(cell);
        };
        // Horizontal moves follow the flat DOM order of the roving buttons
        // (category headers are not roving nodes), like the grid provider does.
        const flatNode = (cell: HTMLElement, n: number): string => {
            const nodes = Array.from(container.querySelectorAll<HTMLElement>('[role="gridcell"] [role="button"]'));
            const idx = nodes.indexOf(cell) + n;
            if (idx < 0 || idx >= nodes.length) throw new Error("no cell in that direction");
            return text(nodes[idx]);
        };
        return { activeCell, text, down, up, right: (c: HTMLElement) => flatNode(c, 1), left: (c: HTMLElement) => flatNode(c, -1), colN: flatNode };
    }

    it("should allow keyboard navigation using arrow keys", async () => {
        const onChoose = vi.fn();
        const onFinished = vi.fn();
        const { container } = render(<EmojiPicker onChoose={onChoose} onFinished={onFinished} />);

        const input = container.querySelector("input")!;
        await waitFor(() => expect(input).toHaveFocus());
        const { activeCell, text, down, up, left, right, colN } = gridHelpers(container);

        await waitFor(() => expect(text(activeCell())).toEqual("😀"));
        // First arrow key press shows highlight without navigating
        await userEvent.keyboard("[ArrowDown]");
        expect(text(activeCell())).toEqual("😀");
        // Subsequent arrow keys navigate
        const cell0 = activeCell();
        await userEvent.keyboard("[ArrowDown]");
        expect(text(activeCell())).toEqual(down(cell0));
        await userEvent.keyboard("[ArrowUp]");
        expect(text(activeCell())).toEqual(text(cell0));
        await userEvent.keyboard("Flag");
        await waitFor(() => expect(text(activeCell())).not.toEqual("😀"));
        const f0 = activeCell();
        await userEvent.keyboard("[ArrowRight]");
        await userEvent.keyboard("[ArrowRight]");
        expect(text(activeCell())).toEqual(colN(f0, 2));
        const f1 = activeCell();
        await userEvent.keyboard("[ArrowDown]");
        expect(text(activeCell())).toEqual(down(f1));
        const f2 = activeCell();
        await userEvent.keyboard("[ArrowLeft]");
        expect(text(activeCell())).toEqual(left(f2));
        const f3 = activeCell();
        await userEvent.keyboard("[ArrowUp]");
        expect(text(activeCell())).toEqual(up(f3));
        const f4 = activeCell();
        await userEvent.keyboard("[ArrowRight]");
        expect(text(activeCell())).toEqual(right(f4));
        const chosen = text(activeCell());
        await userEvent.keyboard("[Enter]");

        expect(onChoose).toHaveBeenCalledWith(chosen);
        expect(onFinished).toHaveBeenCalled();
    });

    it("should move actual focus when navigating between emojis after Tab", async () => {
        const onChoose = vi.fn();
        const onFinished = vi.fn();
        const { container } = render(<EmojiPicker onChoose={onChoose} onFinished={onFinished} />);

        const input = container.querySelector("input")!;
        await waitFor(() => expect(input).toHaveFocus());

        // Wait for emojis to render
        await waitFor(() => {
            expect(container.querySelector('[role="gridcell"]')).toBeInTheDocument();
        });

        function getEmoji(): string {
            return document.activeElement?.textContent || "";
        }

        function getVirtuallyFocusedEmoji(): string {
            return getActiveEmojiText(container);
        }

        const { activeCell, text, down, up, right } = gridHelpers(container);

        // Initially, arrow keys use virtual focus (aria-activedescendant)
        // The first emoji is virtually focused by default
        expect(input).toHaveFocus();
        expect(getVirtuallyFocusedEmoji()).toEqual("😀");
        expect(getEmoji()).toEqual(""); // No actual emoji has focus

        // First arrow key press shows highlight without navigating
        await userEvent.keyboard("[ArrowDown]");
        expect(input).toHaveFocus(); // Input still has focus
        expect(getVirtuallyFocusedEmoji()).toEqual("😀"); // Virtual focus stayed on first emoji
        expect(getEmoji()).toEqual(""); // No actual emoji has focus

        // Second arrow key press navigates down one row
        const virtualBefore = activeCell();
        await userEvent.keyboard("[ArrowDown]");
        expect(input).toHaveFocus(); // Input still has focus
        expect(getVirtuallyFocusedEmoji()).toEqual(down(virtualBefore));
        expect(getEmoji()).toEqual(""); // No actual emoji has focus

        // Tab to move actual focus to the emoji
        await userEvent.keyboard("[Tab]");
        expect(input).not.toHaveFocus();
        expect(getEmoji()).toEqual(getVirtuallyFocusedEmoji()); // Now emoji has actual focus

        // Arrow keys now move actual DOM focus between emojis
        let real = document.activeElement as HTMLElement;
        await userEvent.keyboard("[ArrowDown]");
        expect(getVirtuallyFocusedEmoji()).toEqual(down(real)); // Actual focus moved down one row
        expect(input).not.toHaveFocus();

        real = document.activeElement as HTMLElement;
        await userEvent.keyboard("[ArrowUp]");
        expect(getVirtuallyFocusedEmoji()).toEqual(up(real)); // Actual focus moved back up
        expect(input).not.toHaveFocus();

        real = document.activeElement as HTMLElement;
        await userEvent.keyboard("[ArrowRight]");
        expect(getVirtuallyFocusedEmoji()).toEqual(right(real)); // Actual focus moved right
        expect(input).not.toHaveFocus();
    });

    it("should not select emoji on Enter press before highlight is shown", async () => {
        const onChoose = vi.fn();
        const onFinished = vi.fn();
        const { container } = render(<EmojiPicker onChoose={onChoose} onFinished={onFinished} />);

        const input = container.querySelector("input")!;
        await waitFor(() => expect(input).toHaveFocus());

        // Wait for emojis to render
        await waitFor(() => {
            expect(container.querySelector('[role="gridcell"]')).toBeInTheDocument();
        });

        // Press Enter immediately without interacting with arrow keys or search
        await userEvent.keyboard("[Enter]");

        // onChoose and onFinished should not be called
        expect(onChoose).not.toHaveBeenCalled();
        expect(onFinished).not.toHaveBeenCalled();

        // Now press arrow key to show highlight
        await userEvent.keyboard("[ArrowDown]");

        // Press Enter again - now it should work
        await userEvent.keyboard("[Enter]");

        // onChoose and onFinished should be called
        expect(onChoose).toHaveBeenCalledWith("😀");
        expect(onFinished).toHaveBeenCalled();
    });

    it("should reset to first emoji when filter is cleared after navigation", async () => {
        const onChoose = vi.fn();
        const onFinished = vi.fn();
        const { container } = render(<EmojiPicker onChoose={onChoose} onFinished={onFinished} />);

        const input = container.querySelector("input")!;
        await waitFor(() => expect(input).toHaveFocus());

        const { activeCell, text, down } = gridHelpers(container);

        // Initially on first emoji
        await waitFor(() => expect(text(activeCell())).toEqual("😀"));

        // Show highlight with first arrow press
        await userEvent.keyboard("[ArrowDown]");
        expect(text(activeCell())).toEqual("😀");

        // Navigate to a different emoji
        const cell0 = activeCell();
        await userEvent.keyboard("[ArrowDown]");
        expect(text(activeCell())).toEqual(down(cell0));
        const cell1 = activeCell();
        await userEvent.keyboard("[ArrowDown]");
        expect(text(activeCell())).toEqual(down(cell1));

        // Type a search query to filter emojis (this sets showHighlight=true)
        await userEvent.type(input, "think");
        await waitFor(() => {
            // After filtering, we should be on the "thinking" emoji
            expect(text(activeCell())).toEqual("🤔");
        });

        // Clear the search filter
        await userEvent.clear(input);

        // After clearing, showHighlight is false, so the highlight is hidden
        // The activeNode might still be on 🤔, but we can't see it

        // Press arrow key - this should reset to first emoji AND show highlight
        await userEvent.keyboard("[ArrowDown]");
        await waitFor(() => {
            expect(text(activeCell())).toEqual("😀"); // Should now be on first emoji with highlight shown
        });

        // Next arrow key should navigate from first emoji
        const first = activeCell();
        await userEvent.keyboard("[ArrowDown]");
        expect(text(activeCell())).toEqual(down(first));
    });

    it("should point aria-activedescendant at the active emoji while searching", async () => {
        const { container } = render(<EmojiPicker onChoose={vi.fn()} onFinished={vi.fn()} />);

        const input = container.querySelector("input")!;
        await waitFor(() => expect(input).toHaveFocus());

        function getActiveEmoji(): HTMLElement {
            return container.querySelector<HTMLElement>('[role="gridcell"] [tabindex="0"]')!;
        }

        // With no query, the input must not claim an active descendant: doing so makes
        // screen readers read out the first emoji merely on focusing the input.
        await waitFor(() => expect(getActiveEmoji()).toBeInTheDocument());
        expect(input).not.toHaveAttribute("aria-activedescendant");

        // Once there's a query, the active emoji must be identified to screen readers,
        // which requires the emoji cells to have IDs for aria-activedescendant to target.
        await userEvent.type(input, "te");
        await waitFor(() => expect(getActiveEmoji().id).not.toEqual(""));

        const activeId = getActiveEmoji().id;
        expect(input).toHaveAttribute("aria-activedescendant", activeId);
        expect(container.querySelectorAll(`[id="${activeId}"]`)).toHaveLength(1);

        // ...and it must follow the selection as the query changes
        await userEvent.type(input, "s");
        await waitFor(() => expect(getActiveEmoji().id).not.toEqual(activeId));
        expect(input).toHaveAttribute("aria-activedescendant", getActiveEmoji().id);
    });

    describe("Category keyboard selection", () => {
        it("check tabindex for the first category when no recent emojis", async () => {
            const { container } = render(<EmojiPicker onChoose={vi.fn()} onFinished={vi.fn()} />);

            await waitFor(() => {
                expect(container.querySelector('[data-category-id="people"]')).toBeInTheDocument();
            });

            // People category should have tabindex="0"
            const peopleTab = container.querySelector('[title*="Smileys"]');
            expect(peopleTab).toHaveAttribute("tabindex", "0");
            expect(peopleTab).toHaveAttribute("aria-selected", "true");

            // Other categories should have tabindex="-1"
            const natureTab = container.querySelector('[title*="Animals"]');
            expect(natureTab).toHaveAttribute("tabindex", "-1");
        });

        it("check tabindex for recent category when recent emojis exist", async () => {
            const { container } = render(
                <EmojiPicker recentEmojis={RECENT_EMOJIS.slice(0, 2)} onChoose={vi.fn()} onFinished={vi.fn()} />,
            );

            await waitFor(() => {
                expect(container.querySelector('[data-category-id="recent"]')).toBeInTheDocument();
            });

            // Recent category should have tabindex="0"
            const recentTab = container.querySelector('[title*="Frequently"]');
            expect(recentTab).toHaveAttribute("tabindex", "0");
            expect(recentTab).toHaveAttribute("aria-selected", "true");

            // People category should have tabindex="-1"
            const peopleTab = container.querySelector('[title*="Smileys"]');
            expect(peopleTab).toHaveAttribute("tabindex", "-1");
        });

        it("should update table position when clicking on a different category tab", async () => {
            const { container } = render(<EmojiPicker onChoose={vi.fn()} onFinished={vi.fn()} />);

            await waitFor(() => {
                expect(container.querySelector('[data-category-id="people"]')).toBeInTheDocument();
            });

            // Initially, people category should be visible
            const peopleTab = container.querySelector('[title*="Smileys"]')!;
            expect(peopleTab).toHaveAttribute("tabindex", "0");

            // Click on nature category tab
            const natureTab = container.querySelector('[title*="Animals"]')!;
            await userEvent.click(natureTab);

            // Wait for scroll and visibility update
            await waitFor(() => {
                const natureCategory = container.querySelector('[data-category-id="nature"]');
                expect(natureCategory).toBeInTheDocument();
            });
        });

        it("should navigate between category tabs using arrow keys", async () => {
            const { container } = render(<EmojiPicker onChoose={vi.fn()} onFinished={vi.fn()} />);

            await waitFor(() => {
                expect(container.querySelector('[data-category-id="people"]')).toBeInTheDocument();
            });

            // Focus on the category header
            const peopleTab = container.querySelector<HTMLButtonElement>('[title*="Smileys"]')!;
            peopleTab.focus();
            expect(peopleTab).toHaveFocus();

            // Press ArrowRight to move to next category
            await userEvent.keyboard("[ArrowRight]");

            // Should focus on next enabled category and trigger scroll
            await waitFor(() => {
                // Verify focus moved away from people tab
                expect(peopleTab).not.toHaveFocus();

                // Verify some other category tab now has focus
                const focusedTab = document.activeElement;
                expect(focusedTab?.getAttribute("role")).toBe("tab");
                expect(focusedTab).not.toBe(peopleTab);
            });
        });

        it("should navigate to first/last category using Home/End keys", async () => {
            const { container } = render(<EmojiPicker onChoose={vi.fn()} onFinished={vi.fn()} />);

            await waitFor(() => {
                expect(container.querySelector('[data-category-id="people"]')).toBeInTheDocument();
            });

            // Focus on the category header
            const peopleTab = container.querySelector<HTMLButtonElement>('[title*="Smileys"]')!;
            peopleTab.focus();

            // Press End to jump to last category
            await userEvent.keyboard("[End]");

            await waitFor(() => {
                const flagsTab = container.querySelector('[title*="Flags"]')!;
                expect(flagsTab).toHaveFocus();
            });

            // Press Home to jump to first category
            await userEvent.keyboard("[Home]");

            await waitFor(() => {
                expect(peopleTab).toHaveFocus();
            });
        });
    });

    describe("Custom emoji", function () {
        const CUSTOM_EMOJIS = [
            {
                shortcode: "blobcat",
                url: "mxc://example.org/blobcat",
                displayUrl: "https://example.org/blobcat.png",
            },
            {
                shortcode: "partyparrot",
                url: "mxc://example.org/partyparrot",
                displayUrl: "https://example.org/partyparrot.png",
            },
        ];

        it("should not show the custom category when no custom emoji are supplied", () => {
            render(<EmojiPicker onChoose={() => false} onFinished={vi.fn()} />);
            expect(screen.queryByRole("tab", { name: "✨" })).not.toBeInTheDocument();
        });

        it("should enable the custom category when custom emoji are supplied", () => {
            render(<EmojiPicker onChoose={() => false} onFinished={vi.fn()} customEmojis={CUSTOM_EMOJIS} />);
            expect(screen.getByRole("tab", { name: "✨" })).toBeEnabled();
        });

        it("should filter custom emoji by shortcode", async () => {
            const { container } = render(
                <EmojiPicker onChoose={() => false} onFinished={vi.fn()} customEmojis={CUSTOM_EMOJIS} />,
            );
            const input = container.querySelector("input")!;
            await userEvent.type(input, "blob");
            await waitFor(() => {
                expect(container.querySelector('img[alt="blobcat"]')).toBeInTheDocument();
            });
            expect(container.querySelector('img[alt="partyparrot"]')).not.toBeInTheDocument();
        });

        it("should call onChooseCustomEmoji and finish when a custom emoji is clicked", async () => {
            const onChooseCustomEmoji = vi.fn();
            const onFinished = vi.fn();
            const onRecordRecent = vi.fn();
            const { container } = render(
                <EmojiPicker
                    onChoose={() => false}
                    onFinished={onFinished}
                    onRecordRecent={onRecordRecent}
                    customEmojis={CUSTOM_EMOJIS}
                    onChooseCustomEmoji={onChooseCustomEmoji}
                />,
            );
            // Filter down to a single custom emoji so that its row gets rendered
            const input = container.querySelector("input")!;
            await userEvent.type(input, "blobcat");
            const button = await waitFor(() => {
                const btn = container.querySelector('img[alt="blobcat"]')!.closest('[role="button"]');
                expect(btn).toBeInTheDocument();
                return btn!;
            });
            await userEvent.click(button);
            expect(onChooseCustomEmoji).toHaveBeenCalledWith(CUSTOM_EMOJIS[0]);
            expect(onFinished).toHaveBeenCalled();
            expect(onRecordRecent).not.toHaveBeenCalled();
        });
    });
});
