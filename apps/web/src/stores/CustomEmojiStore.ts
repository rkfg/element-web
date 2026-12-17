/*
 * Copyright 2024 New Vector Ltd.
 * Copyright 2023 Conor Neilson <conor.neilson@gmail.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import {
    type MatrixEvent,
    RoomEvent,
    RoomStateEvent,
    SyncState,
} from "matrix-js-sdk/src/matrix";

import { AsyncStoreWithClient } from "./AsyncStoreWithClient";
import defaultDispatcher from "../dispatcher/dispatcher";
import type { ActionPayload } from "../dispatcher/payloads";
import { Action } from "../dispatcher/actions";
import type { CustomEmojiItem, CustomEmojiPack, ImageUsage, PackContent, PackImages } from "../customisations/CustomEmoji";

const ACCOUNT_DATA_USER_EMOJI_TYPE = "im.ponies.user_emotes";
const ACCOUNT_DATA_GLOBAL_EMOJI_TYPE = "im.ponies.emote_rooms";
const ROOM_EMOJI_TYPE = "m.room.emoji";

/**
 * Order custom emoji for display: those in `recentlyAdded` first (most recent
 * first, so a freshly uploaded pack can be edited right away), everything else
 * alphabetically by shortcode. Callers that want the boost keep the list in
 * component state so it resets when the view unmounts; pass an empty list for
 * purely alphabetical order.
 */
export function sortCustomEmojiItems(items: CustomEmojiItem[], recentlyAdded: string[]): CustomEmojiItem[] {
    const ranks = new Map(recentlyAdded.map((code, index) => [code, index]));
    return [...items].sort((a, b) => {
        const rankA = ranks.get(a.shortcode);
        const rankB = ranks.get(b.shortcode);
        if (rankA !== undefined && rankB !== undefined) return rankB - rankA;
        if (rankA !== undefined) return -1;
        if (rankB !== undefined) return 1;
        return a.shortcode.localeCompare(b.shortcode);
    });
}

interface IEmoteRoomsContent {
    rooms?: Record<string, { configRoomId: string }>;
}

  interface IUserEmotesContent {
    images?: PackImages;
}

export class CustomEmojiStore extends AsyncStoreWithClient<Record<string, CustomEmojiItem[]>> {
    private userEmojiPack: CustomEmojiPack | undefined;
    // The raw account-data images map, kept so the settings tab can edit and
    // remove entries without losing fields the picker does not use.
    private userEmojiImages: PackImages = {};
    private globalEmojiPacks: CustomEmojiPack[] = [];
    private roomEmojiPacks: Map<string, CustomEmojiPack[]> = new Map();
    private customEmojiByRoom: Record<string, CustomEmojiItem[]> = {};

    public constructor() {
        super(defaultDispatcher);
    }

    protected async onReady(): Promise<void> {
        await this.loadUserEmojiPack();
        await this.loadGlobalEmojiPacks();
    }

    protected async onNotReady(): Promise<void> {
        this.resetCustomEmoji();
        if (this.matrixClient) {
            this.matrixClient.removeListener(RoomEvent.AccountData, this.onRoomAccountData);
            this.matrixClient.removeListener(RoomStateEvent.Events, this.onRoomState);
        }
        super.onNotReady();
    }

    protected async onAction(payload: ActionPayload): Promise<void> {
        switch (payload.action) {
            case Action.ClientStarted:
            case "MatrixActions.sync":
                if (payload.state === SyncState.Syncing && payload.prevState !== SyncState.Syncing) {
                    await this.loadUserEmojiPack();
                    await this.loadGlobalEmojiPacks();
                }
                break;
        }
    }

    private async loadUserEmojiPack(): Promise<void> {
        if (!this.matrixClient) return;

        const event = this.matrixClient.getAccountData(ACCOUNT_DATA_USER_EMOJI_TYPE as keyof typeof this.matrixClient.getAccountData);
        const content = event?.getContent<IUserEmotesContent>();
        if (content?.images) {
            this.userEmojiImages = content.images;
            this.userEmojiPack = this.createPackFromImages(
                this.matrixClient.getUserId()!,
                content.images,
            );
        } else {
            this.userEmojiImages = {};
            this.userEmojiPack = undefined;
        }
        this.updateCache();
    }

    private async loadGlobalEmojiPacks(): Promise<void> {
        if (!this.matrixClient) return;

        const event = this.matrixClient.getAccountData(ACCOUNT_DATA_GLOBAL_EMOJI_TYPE as keyof typeof this.matrixClient.getAccountData);
        const content = event?.getContent<IEmoteRoomsContent>();

        this.globalEmojiPacks = [];

        if (content?.rooms) {
            for (const roomId of Object.keys(content.rooms)) {
                // For now, load emoji packs from the current room if it matches
                // A full implementation would load from the config room
                const room = this.matrixClient.getRoom(roomId);
                if (room) {
                    this.loadRoomEmojiPacks(roomId);
                }
            }
        }
        this.updateCache();
    }

    private onRoomAccountData = (event: MatrixEvent): void => {
        const roomId = event.getRoomId();
        if (!roomId) return;

        const type = event.getType();
        if (type === ACCOUNT_DATA_USER_EMOJI_TYPE || type === ACCOUNT_DATA_GLOBAL_EMOJI_TYPE) {
            // Reload emoji packs for this room
            if (type === ACCOUNT_DATA_USER_EMOJI_TYPE) {
                this.loadUserEmojiPack();
            } else {
                this.loadGlobalEmojiPacks();
            }
        }
    };

    private onRoomState = (event: MatrixEvent): void => {
        const roomId = event.getRoomId();
        if (!roomId) return;

        const type = event.getType();
        if (type === ROOM_EMOJI_TYPE) {
            this.loadRoomEmojiPacks(roomId);
        }
    };

    private loadRoomEmojiPacks(roomId: string): void {
        const room = this.matrixClient?.getRoom(roomId);
        if (!room) return;

        const packs: CustomEmojiPack[] = [];
        const events = room.currentState.getStateEvents(ROOM_EMOJI_TYPE) as MatrixEvent[];
        for (const event of events) {
            const content = event.getContent<PackContent>();
            if (content.images) {
                packs.push(this.createPackFromImages(event.getStateKey()!, content.images, content));
            }
        }
        this.roomEmojiPacks.set(roomId, packs);
        this.updateCache();
    }

    private createPackFromImages(
        id: string,
        images: PackImages,
        content?: PackContent,
    ): CustomEmojiPack {
        const emojiItems: CustomEmojiItem[] = [];
        for (const [shortcode, image] of Object.entries(images) as [string, { url: string; body?: string; usage?: string[] } | unknown][]) {
            if (typeof (image as { url: string }).url === "string") {
                emojiItems.push({
                    shortcode,
                    url: (image as { url: string }).url,
                    body: (image as { body?: string }).body,
                    usage: (image as { usage?: ImageUsage[] }).usage,
                });
            }
        }
        return {
            id,
            meta: content?.pack,
            images: emojiItems,
        };
    }

    private resetCustomEmoji(): void {
        this.userEmojiPack = undefined;
        this.userEmojiImages = {};
        this.globalEmojiPacks = [];
        this.roomEmojiPacks.clear();
        this.customEmojiByRoom = {};
        this.updateCache();
    }

    private updateCache(): void {
        if (!this.matrixClient) return;

        const rooms = this.matrixClient.getRooms();
        const newCache: Record<string, CustomEmojiItem[]> = {};

        for (const room of rooms) {
            newCache[room.roomId] = this.getCustomEmojiForRoom(room.roomId);
        }

        this.customEmojiByRoom = newCache;
        this.updateState(this.customEmojiByRoom);
    }

    public getCustomEmojiForRoom(roomId: string): CustomEmojiItem[] {
        const items: CustomEmojiItem[] = [];
        // 1. User pack
        if (this.userEmojiPack) {
            items.push(...this.userEmojiPack.images);
        }
        // 2. Global packs
        items.push(...this.globalEmojiPacks.flatMap((p) => p.images));
        // 3. Room packs
        const roomPacks = this.roomEmojiPacks.get(roomId);
        if (roomPacks) {
            items.push(...roomPacks.flatMap((p) => p.images));
        }
        // The picker is always alphabetical; the session boost for freshly
        // uploaded emoji is a settings-tab convenience only.
        return sortCustomEmojiItems(items, []);
    }

    /**
     * The emoji in the user's own pack (im.ponies.user_emotes account data),
     * alphabetically by shortcode.
     */
    public getUserEmojiItems(): CustomEmojiItem[] {
        return sortCustomEmojiItems(this.userEmojiPack?.images ?? [], []);
    }

    /**
     * The raw image map of the user's own pack, for editing in the settings tab.
     */
    public getUserEmojiPackImages(): PackImages {
        return this.userEmojiImages;
    }

    /**
     * The emoji packs contributed by rooms and the global pack list, each with
     * a display source, for read-only listing in the settings tab.
     */
    public getSharedEmojiPacks(): { source: string; roomId?: string; images: CustomEmojiItem[] }[] {
        const packs: { source: string; roomId?: string; images: CustomEmojiItem[] }[] = [];
        for (const [roomId, roomPacks] of this.roomEmojiPacks) {
            for (const pack of roomPacks) {
                packs.push({
                    source: pack.meta?.display_name ?? pack.id,
                    roomId,
                    images: pack.images,
                });
            }
        }
        return packs;
    }

    /**
     * Replace the user's own emoji pack. The account-data listener reloads the
     * pack, so the picker and settings stay in sync.
     */
    public async saveUserEmojiPack(images: PackImages): Promise<void> {
        if (!this.matrixClient) return;

        // im.ponies.user_emotes is not among the SDK's typed account data events
        const setAccountData = this.matrixClient.setAccountData as unknown as (
            type: string,
            content: { images: PackImages },
        ) => Promise<unknown>;
        await setAccountData.call(this.matrixClient, ACCOUNT_DATA_USER_EMOJI_TYPE, { images });
        await this.loadUserEmojiPack();
    }

    public getCustomEmojiUrlForShortcode(roomId: string, shortcode: string): string | undefined {
        const items = this.getCustomEmojiForRoom(roomId);
        return items.find((i) => i.shortcode === shortcode)?.url;
    }

    public addRoom(roomId: string): void {
        this.loadRoomEmojiPacks(roomId);
    }

    public removeRoom(roomId: string): void {
        this.roomEmojiPacks.delete(roomId);
        this.updateCache();
    }

    public start(): Promise<void> {
        if (this.matrixClient) {
            this.matrixClient.on(RoomEvent.AccountData, this.onRoomAccountData);
            this.matrixClient.on(RoomStateEvent.Events, this.onRoomState);
        }
        return super.start();
    }

    }

export const customEmojiStore = new CustomEmojiStore();
