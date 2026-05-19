/*
Copyright 2024 New Vector Ltd.

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

import { type ActionPayload } from "../payloads";
import { type Action } from "../actions";
import { type TimelineRenderingType } from "../../contexts/RoomContext";

interface ICustomEmojiInsertPayload extends ActionPayload {
    action: Action.CustomEmojiInsert;
    timelineRenderingType: TimelineRenderingType;
    shortcode: string;
    url: string;
}

export type CustomEmojiInsertPayload = ICustomEmojiInsertPayload;
