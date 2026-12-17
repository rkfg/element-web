/*
 * Copyright 2026 Element Creations Ltd.
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import React, { useCallback } from "react";

import { RovingButton, type ButtonEvent } from "./RovingButton";
import styles from "./EmojiPicker.module.css";

/**
 * A custom emoji from an emoji pack (im.ponies/emote_rooms), as opposed to the
 * standard emoji defined by Unicode.
 */
export interface CustomEmojiItem {
    /**
     * The shortcode of the emoji, without surrounding colons, e.g. `blobcat`.
     */
    shortcode: string;
    /**
     * The canonical `mxc://` URL of the emoji image.
     */
    url: string;
    /**
     * An optional alternative display name for the emoji.
     */
    body?: string;
    /**
     * An HTTP URL to render the image from, e.g. resolved from {@link url} via
     * the media proxy. Falls back to {@link url} when absent.
     */
    displayUrl?: string;
}

interface IProps {
    /**
     * The custom emoji to render.
     */
    emoji: CustomEmojiItem;
    /**
     * Called when the emoji is clicked.
     *
     * @param ev - The button event
     * @param emoji - The emoji that was clicked
     */
    onClick: (ev: ButtonEvent, emoji: CustomEmojiItem) => void;
    /**
     * Called when the mouse enters the emoji.
     *
     * @param emoji - The emoji that the mouse entered
     */
    onMouseEnter: (emoji: CustomEmojiItem) => void;
    /**
     * Called when the mouse leaves the emoji.
     *
     * @param emoji - The emoji that the mouse left
     */
    onMouseLeave: (emoji: CustomEmojiItem) => void;
    /**
     * The id to use for the emoji button.
     */
    id?: string;
}

/**
 * A single custom emoji cell rendered in the emoji picker.
 */
export const CustomEmoji = React.memo(function CustomEmoji({
    onClick,
    onMouseEnter,
    onMouseLeave,
    emoji,
    id,
}: IProps): React.ReactNode {
    const onMouseEnterWrapped = useCallback(() => onMouseEnter(emoji), [onMouseEnter, emoji]);
    const onMouseLeaveWrapped = useCallback(() => onMouseLeave(emoji), [onMouseLeave, emoji]);

    return (
        <RovingButton
            id={id}
            onClick={(ev) => onClick(ev, emoji)}
            onMouseEnter={onMouseEnterWrapped}
            onMouseLeave={onMouseLeaveWrapped}
            focusOnMouseOver
        >
            <div className={styles.item}>
                <img className={styles.itemImage} src={emoji.displayUrl || emoji.url} alt={emoji.shortcode} />
            </div>
        </RovingButton>
    );
});