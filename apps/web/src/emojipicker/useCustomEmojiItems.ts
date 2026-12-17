/*
 * Copyright 2026 Element Creations Ltd.
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import { useEffect, useState } from "react";
import { type CustomEmojiItem } from "@element-hq/web-shared-components";

import { customEmojiStore } from "../stores/CustomEmojiStore";
import { UPDATE_EVENT } from "../stores/AsyncStore";
import { mediaFromMxc } from "../customisations/Media";
import SettingsStore from "../settings/SettingsStore";

/**
 * Resolve the custom emoji available in a room for display in the emoji picker.
 *
 * Returns an empty list when no room is given or the `feature_custom_emoji` lab
 * setting is disabled. The list updates when the custom emoji store changes.
 *
 * @param roomId - The room to load custom emoji for, if any
 * @returns The custom emoji items to show in the picker
 */
export function useCustomEmojiItems(roomId: string | undefined): CustomEmojiItem[] {
    const [items, setItems] = useState<CustomEmojiItem[]>([]);

    useEffect(() => {
        if (!roomId || !SettingsStore.getValue("feature_custom_emoji")) {
            setItems([]);
            return;
        }

        const load = (): void => {
            setItems(
                customEmojiStore.getCustomEmojiForRoom(roomId).map((emoji) => ({
                    shortcode: emoji.shortcode,
                    url: emoji.url,
                    body: emoji.body,
                    displayUrl: mediaFromMxc(emoji.url).srcHttp ?? undefined,
                })),
            );
        };

        load();
        customEmojiStore.addListener(UPDATE_EVENT, load);
        return () => {
            customEmojiStore.removeListener(UPDATE_EVENT, load);
        };
    }, [roomId]);

    return items;
}