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
            <div className="mx_EmojiPicker_footer mx_EmojiPicker_preview">
                <img
                    src={this.props.emoji.displayUrl || this.props.emoji.url}
                    alt={this.props.emoji.shortcode}
                    className="mx_EmojiPicker_preview_emoji"
                    style={{ width: 64, height: 64, objectFit: "contain" }}
                />
                <div className="mx_EmojiPicker_preview_text">
                    <div className="mx_EmojiPicker_name mx_EmojiPicker_preview_name">
                        {this.props.emoji.body || this.props.emoji.shortcode}
                    </div>
                    <div className="mx_EmojiPicker_shortcode">{this.props.emoji.shortcode}</div>
                </div>
            </div>
        );
    }
}

export default PreviewCustomEmoji;
