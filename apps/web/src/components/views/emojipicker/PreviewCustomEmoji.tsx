/*
 * Copyright 2024 New Vector Ltd.
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import React from "react";
import { _t } from "../../../languageHandler";
import type { ICustomEmojiItem } from "./EmojiPicker";

interface IProps {
    emoji: ICustomEmojiItem;
}

class PreviewCustomEmoji extends React.PureComponent<IProps> {
    public render(): React.ReactNode {
        return (
            <section className="mx_EmojiPicker_footer mx_EmojiPicker_category">
                <h2 className="mx_EmojiPicker_quick_header mx_EmojiPicker_category_label">
                    <span className="mx_EmojiPicker_name">{this.props.emoji.shortcode}</span>
                    <span className="mx_EmojiPicker_shortcode">
                        :{this.props.emoji.shortcode}:
                    </span>
                </h2>
                <div className="mx_EmojiPicker_preview" aria-hidden="true">
                    <img
                        src={this.props.emoji.displayUrl || this.props.emoji.url}
                        alt={this.props.emoji.shortcode}
                        className="mx_EmojiPicker_preview_emoji"
                        style={{ width: 64, height: 64, objectFit: "contain" }}
                    />
                </div>
            </section>
        );
    }
}

export default PreviewCustomEmoji;
