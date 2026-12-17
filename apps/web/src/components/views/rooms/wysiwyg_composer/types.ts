/*
Copyright 2024 New Vector Ltd.
Copyright 2022 The Matrix.org Foundation C.I.C.

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

export type ComposerFunctions = {
    clear: () => void;
    insertText: (text: string) => void;
    /**
     * Inserts a custom emoji at the cursor. Optional because the WYSIWYG editor
     * (matrix-wysiwyg) does not provide it; insertion is only supported by the
     * plain-text composer.
     */
    insertCustomEmoji?: (shortcode: string, url: string) => void;
};

export type SubSelection = Pick<Selection, "anchorNode" | "anchorOffset" | "focusNode" | "focusOffset"> & {
    isForward: boolean;
};
