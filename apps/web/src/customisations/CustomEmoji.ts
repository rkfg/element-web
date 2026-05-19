/*
 * Copyright 2024 New Vector Ltd.
 * Copyright 2023 Conor Neilson <conor.neilson@gmail.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import type { ImageInfo } from "matrix-js-sdk/src/types";

export enum ImageUsage {
    Emoticon = "emoticon",
    Sticker = "sticker",
}

export type PackImage = {
    url: string;
    body?: string;
    usage?: ImageUsage[];
    info?: ImageInfo;
};

export type PackImages = Record<string, PackImage>;

export type PackMeta = {
    display_name?: string;
    avatar_url?: string;
    attribution?: string;
    usage?: ImageUsage[];
};

export type PackContent = {
    pack?: PackMeta;
    images?: PackImages;
};

export type CustomEmojiItem = {
    shortcode: string;
    url: string;
    body?: string;
    usage?: ImageUsage[];
};

export type CustomEmojiPack = {
    id: string;
    meta?: PackMeta;
    images: CustomEmojiItem[];
};
