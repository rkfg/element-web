/*
Copyright 2024 New Vector Ltd.
Copyright 2022 The Matrix.org Foundation C.I.C.

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

import React, { type JSX } from "react";

import { type MenuProps } from "../../../../structures/ContextMenu";
import { EmojiButton } from "../../EmojiButton";
import dis from "../../../../../dispatcher/dispatcher";
import { type ComposerInsertPayload } from "../../../../../dispatcher/payloads/ComposerInsertPayload";
import type { CustomEmojiInsertPayload } from "../../../../../dispatcher/payloads/CustomEmojiInsertPayload";
import { Action } from "../../../../../dispatcher/actions";
import { useScopedRoomContext } from "../../../../../contexts/ScopedRoomContext.tsx";

interface EmojiProps {
    menuPosition: MenuProps;
}

export function Emoji({ menuPosition }: EmojiProps): JSX.Element {
    const roomContext = useScopedRoomContext("timelineRenderingType");
    const { room } = useScopedRoomContext("room");

    return (
        <EmojiButton
            menuPosition={menuPosition}
            roomId={room?.roomId}
            addEmoji={(emoji) => {
                // Dispatch ComposerInsert action for regular emoji
                dis.dispatch<ComposerInsertPayload>({
                    action: Action.ComposerInsert,
                    text: emoji,
                    timelineRenderingType: roomContext.timelineRenderingType,
                });
                return true;
            }}
            addCustomEmoji={(shortcode, url) => {
                // Dispatch CustomEmojiInsert action for custom emoji
                dis.dispatch<CustomEmojiInsertPayload>({
                    action: Action.CustomEmojiInsert,
                    timelineRenderingType: roomContext.timelineRenderingType,
                    shortcode,
                    url,
                });
                return true;
            }}
        />
    );
}
