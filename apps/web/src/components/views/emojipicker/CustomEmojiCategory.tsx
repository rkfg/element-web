/*
 * Copyright 2024 New Vector Ltd.
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import React, { type JSX } from "react";
import { EMOJI_HEIGHT, EMOJIS_PER_ROW, CATEGORY_HEADER_HEIGHT, type ICustomEmojiItem } from "./EmojiPicker";
import LazyRenderList from "../elements/LazyRenderList";
import { RovingAccessibleButton } from "../../../accessibility/RovingTabIndex";

const OVERFLOW_ROWS = 3;

interface IProps {
    id: string;
    name: string;
    heightBefore: number;
    viewportHeight: number;
    scrollTop: number;
    emojis: ICustomEmojiItem[];
    onClick(emoji: ICustomEmojiItem): void;
    onMouseEnter(emoji: ICustomEmojiItem): void;
    onMouseLeave(): void;
}

class CustomEmojiCategory extends React.PureComponent<IProps> {
    private renderEmojiRow = (rowIndex: number): JSX.Element => {
        const { onClick, onMouseEnter, onMouseLeave, emojis } = this.props;
        const emojisForRow = emojis.slice(rowIndex * EMOJIS_PER_ROW, (rowIndex + 1) * EMOJIS_PER_ROW);
        return (
            <div key={rowIndex} role="row">
                {emojisForRow.map((emoji) => (
                    <div role="gridcell" className="mx_EmojiPicker_item_wrapper" key={emoji.shortcode}>
                        <RovingAccessibleButton
                            onClick={() => onClick(emoji)}
                            onMouseEnter={() => onMouseEnter(emoji)}
                            onMouseLeave={onMouseLeave}
                            id={`mx_EmojiPicker_item_${this.props.id}_${emoji.shortcode}`}
                        >
                            <div className="mx_EmojiPicker_item">
                                <img
                                    src={emoji.displayUrl || emoji.url}
                                    alt={emoji.shortcode}
                                    style={{ width: 24, height: 24, objectFit: "contain" }}
                                />
                            </div>
                        </RovingAccessibleButton>
                    </div>
                ))}
            </div>
        );
    };

    public render(): React.ReactNode {
        const { emojis, name, heightBefore, viewportHeight, scrollTop } = this.props;
        if (!emojis || emojis.length === 0) {
            return null;
        }
        const rows = new Array(Math.ceil(emojis.length / EMOJIS_PER_ROW));
        for (let counter = 0; counter < rows.length; ++counter) {
            rows[counter] = counter;
        }

        const viewportTop = scrollTop;
        const viewportBottom = viewportTop + viewportHeight;
        const listTop = heightBefore + CATEGORY_HEADER_HEIGHT;
        const listBottom = listTop + rows.length * EMOJI_HEIGHT;
        const top = Math.max(viewportTop, listTop);
        const bottom = Math.min(viewportBottom, listBottom);
        const localHeight = Math.max(0, bottom - top);
        const localScrollTop = Math.max(0, scrollTop - listTop);

        return (
            <section
                id={`mx_EmojiPicker_category_${this.props.id}`}
                className="mx_EmojiPicker_category"
                data-category-id={this.props.id}
                role="tabpanel"
                aria-label={name}
            >
                <h2 className="mx_EmojiPicker_category_label">{name}</h2>
                <LazyRenderList
                    className="mx_EmojiPicker_list"
                    itemHeight={EMOJI_HEIGHT}
                    items={rows}
                    scrollTop={localScrollTop}
                    height={localHeight}
                    overflowItems={OVERFLOW_ROWS}
                    overflowMargin={0}
                    renderItem={this.renderEmojiRow}
                    role="grid"
                    aria-multiselectable
                />
            </section>
        );
    }
}

export default CustomEmojiCategory;
