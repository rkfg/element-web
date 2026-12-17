/*
 * Copyright 2026 Element Creations Ltd.
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import React from "react";
import classNames from "classnames";

import { type CustomEmojiItem } from "./CustomEmoji";
import styles from "./EmojiPicker.module.css";

interface IProps {
    /**
     * The custom emoji to preview.
     */
    emoji: CustomEmojiItem;
}

/**
 * A preview of a selected custom emoji, showing the image, its display name and
 * its shortcode.
 */
export const PreviewCustomEmoji: React.FC<IProps> = ({ emoji }) => {
    return (
        <div className={styles.footer}>
            <img className={styles.previewImage} src={emoji.displayUrl || emoji.url} alt={emoji.shortcode} />
            <div className={styles.previewText}>
                <div className={classNames(styles.name, styles.previewName)}>{emoji.body || emoji.shortcode}</div>
                <div className={styles.shortcode}>{emoji.shortcode}</div>
            </div>
        </div>
    );
};