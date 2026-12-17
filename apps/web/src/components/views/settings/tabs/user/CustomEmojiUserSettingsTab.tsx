/*
 * Copyright 2026 Element Creations Ltd.
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import React, { type JSX, useEffect, useId, useRef, useState } from "react";
import { Button, Form, Label, TextInput } from "@vector-im/compound-web";
import { logger } from "matrix-js-sdk/src/logger";

import { _t } from "../../../../../languageHandler";
import { MatrixClientPeg } from "../../../../../MatrixClientPeg";
import { mediaFromMxc } from "../../../../../customisations/Media";
import {
    ImageUsage,
    type CustomEmojiItem,
    type PackImage,
    type PackImages,
} from "../../../../../customisations/CustomEmoji";
import { customEmojiStore } from "../../../../../stores/CustomEmojiStore";
import { UPDATE_EVENT } from "../../../../../stores/AsyncStore";
import SettingsTab from "../SettingsTab";
import { SettingsSection } from "../../shared/SettingsSection";
import { SettingsSubsection } from "../../shared/SettingsSubsection";

/**
 * Re-render the tab whenever the custom emoji store changes, so the lists stay
 * in sync with account-data and room-state updates.
 */
function useCustomEmojiStoreUpdate(): void {
    const [, setRevision] = useState(0);
    useEffect(() => {
        const update = (): void => setRevision((r) => r + 1);
        customEmojiStore.addListener(UPDATE_EVENT, update);
        return () => {
            customEmojiStore.removeListener(UPDATE_EVENT, update);
        };
    }, []);
}

/** Normalise a shortcode typed by the user: trim and strip surrounding colons */
function normalizeShortcode(shortcode: string): string {
    return shortcode.trim().replace(/^:+/, "").replace(/:+$/, "");
}

interface IEmojiPreviewProps {
    item: CustomEmojiItem;
}

function EmojiPreview({ item }: IEmojiPreviewProps): JSX.Element {
    return (
        <img
            className="mx_CustomEmojiTab_preview"
            src={mediaFromMxc(item.url).srcHttp ?? undefined}
            alt={item.shortcode}
        />
    );
}

interface IMyEmojiRowProps {
    item: CustomEmojiItem;
}

/**
 * One row of the user's own emoji pack, with inline edit and delete.
 */
function MyEmojiRow({ item }: IMyEmojiRowProps): JSX.Element {
    const shortcodeId = useId();
    const bodyId = useId();
    const [editing, setEditing] = useState(false);
    const [shortcode, setShortcode] = useState(item.shortcode);
    const [body, setBody] = useState(item.body ?? "");
    const [file, setFile] = useState<File | undefined>(undefined);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | undefined>(undefined);
    const [confirmDelete, setConfirmDelete] = useState(false);

    const onSave = async (): Promise<void> => {
        const code = normalizeShortcode(shortcode);
        if (!code) {
            setError(_t("settings|custom_emoji|shortcode_required"));
            return;
        }
        setBusy(true);
        setError(undefined);
        try {
            const images: PackImages = { ...customEmojiStore.getUserEmojiPackImages() };
            const old: PackImage = images[item.shortcode] ?? { url: item.url };
            let url = old.url;
            if (file) {
                const { content_uri } = await MatrixClientPeg.safeGet().uploadContent(file, {
                    name: file.name,
                });
                url = content_uri;
            }
            if (code !== item.shortcode && images[code]) {
                setError(_t("settings|custom_emoji|shortcode_exists"));
                return;
            }
            delete images[item.shortcode];
            images[code] = { ...old, url, body: body || undefined };
            await customEmojiStore.saveUserEmojiPack(images);
            setEditing(false);
        } catch (e) {
            logger.error("Failed to update custom emoji", e);
            setError(_t("settings|custom_emoji|save_error"));
        } finally {
            setBusy(false);
        }
    };

    const onDelete = async (): Promise<void> => {
        setBusy(true);
        setError(undefined);
        try {
            const images: PackImages = { ...customEmojiStore.getUserEmojiPackImages() };
            delete images[item.shortcode];
            await customEmojiStore.saveUserEmojiPack(images);
        } catch (e) {
            logger.error("Failed to remove custom emoji", e);
            setError(_t("settings|custom_emoji|save_error"));
        } finally {
            setBusy(false);
            setConfirmDelete(false);
        }
    };

    if (editing) {
        return (
            <Form.Root
                className="mx_CustomEmojiTab_form"
                onSubmit={(ev) => {
                    ev.preventDefault();
                    ev.stopPropagation();
                }}
            >
                <Form.Field name={`shortcode-${shortcodeId}`}>
                    <Label htmlFor={shortcodeId}>{_t("settings|custom_emoji|shortcode")}</Label>
                    <TextInput id={shortcodeId} value={shortcode} onChange={(ev) => setShortcode(ev.target.value)} />
                </Form.Field>
                <Form.Field name={`body-${bodyId}`}>
                    <Label htmlFor={bodyId}>{_t("settings|custom_emoji|display_name")}</Label>
                    <TextInput id={bodyId} value={body} onChange={(ev) => setBody(ev.target.value)} />
                </Form.Field>
                <Form.Field name={`file-${shortcodeId}`}>
                    <Label htmlFor={`${shortcodeId}-file`}>{_t("settings|custom_emoji|replace_image")}</Label>
                    <input
                        id={`${shortcodeId}-file`}
                        type="file"
                        accept="image/*"
                        onChange={(ev) => setFile(ev.target.files?.[0])}
                    />
                </Form.Field>
                {error && <div className="mx_CustomEmojiTab_error">{error}</div>}
                <div className="mx_CustomEmojiTab_actions">
                    <Button kind="primary" onClick={() => void onSave()} disabled={busy}>
                        {_t("settings|custom_emoji|save")}
                    </Button>
                    <Button
                        onClick={() => {
                            setEditing(false);
                            setError(undefined);
                        }}
                    >
                        {_t("action|cancel")}
                    </Button>
                </div>
            </Form.Root>
        );
    }

    return (
        <div className="mx_CustomEmojiTab_row">
            <EmojiPreview item={item} />
            <div className="mx_CustomEmojiTab_details">
                <div className="mx_CustomEmojiTab_shortcode">:{item.shortcode}:</div>
                {item.body && <div className="mx_CustomEmojiTab_body">{item.body}</div>}
            </div>
            {error && <div className="mx_CustomEmojiTab_error">{error}</div>}
            <Button onClick={() => setEditing(true)} disabled={busy}>
                {_t("action|edit")}
            </Button>
            <Button
                onClick={() => {
                    if (confirmDelete) {
                        void onDelete();
                    } else {
                        setConfirmDelete(true);
                    }
                }}
                disabled={busy}
            >
                {confirmDelete
                    ? _t("settings|custom_emoji|confirm_delete")
                    : _t("action|delete")}
            </Button>
        </div>
    );
}

/** Derive the shortcode from a file name: no extension, spaces become underscores */
function shortcodeFromFilename(name: string): string {
    return name.replace(/\.[^.]+$/, "").trim().replace(/\s+/g, "_");
}

/** Derive the display name from a file name: no extension, otherwise as typed */
function displayNameFromFilename(name: string): string {
    return name.replace(/\.[^.]+$/, "").trim();
}

/**
 * Form to upload one or more emoji into the user's own pack. The shortcode and
 * display name are derived from the file names; entries whose shortcode
 * already exists in the pack are skipped so re-uploading a pack is safe.
 */
function AddEmojiForm(): JSX.Element {
    const fileInputId = useId();
    const [files, setFiles] = useState<File[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | undefined>(undefined);
    const [notice, setNotice] = useState<string | undefined>(undefined);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const onAdd = async (): Promise<void> => {
        if (files.length === 0) {
            setError(_t("settings|custom_emoji|file_required"));
            return;
        }
        setBusy(true);
        setError(undefined);
        setNotice(undefined);
        try {
            // The first file wins when several share a shortcode
            const chosen = new Map<string, File>();
            for (const file of files) {
                const code = shortcodeFromFilename(file.name);
                if (!code || chosen.has(code)) continue;
                chosen.set(code, file);
            }

            const images: PackImages = { ...customEmojiStore.getUserEmojiPackImages() };
            const skipped = Array.from(chosen.keys()).filter((code) => images[code]);
            const toUpload = Array.from(chosen.keys()).filter((code) => !images[code]);

            if (toUpload.length === 0) {
                setNotice(_t("settings|custom_emoji|upload_skipped", { codes: skipped.join(", ") }));
                return;
            }

            const results = await Promise.allSettled(
                toUpload.map((code) => {
                    const file = chosen.get(code)!;
                    return MatrixClientPeg.safeGet().uploadContent(file, { name: file.name });
                }),
            );

            const failed: string[] = [];
            toUpload.forEach((code, index) => {
                const result = results[index];
                if (result.status === "rejected") {
                    logger.error("Failed to upload custom emoji", result.reason);
                    failed.push(code);
                    return;
                }
                images[code] = {
                    url: result.value.content_uri,
                    body: displayNameFromFilename(chosen.get(code)!.name) || undefined,
                    usage: [ImageUsage.Emoticon],
                };
            });
            await customEmojiStore.saveUserEmojiPack(images);

            setFiles([]);
            if (fileInputRef.current) fileInputRef.current.value = "";

            const messages: string[] = [];
            if (skipped.length > 0) {
                messages.push(
                    _t("settings|custom_emoji|upload_skipped", { codes: skipped.join(", ") }),
                );
            }
            if (failed.length > 0) {
                messages.push(_t("settings|custom_emoji|upload_failed", { codes: failed.join(", ") }));
            }
            if (messages.length > 0) setNotice(messages.join(" "));
        } catch (e) {
            logger.error("Failed to add custom emoji", e);
            setError(_t("settings|custom_emoji|save_error"));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Form.Root
            className="mx_CustomEmojiTab_form"
            onSubmit={(ev) => {
                ev.preventDefault();
                ev.stopPropagation();
            }}
        >
            <Form.Field name={`files-${fileInputId}`}>
                <Label htmlFor={fileInputId}>{_t("settings|custom_emoji|image_files")}</Label>
                <input
                    id={fileInputId}
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(ev) => setFiles(Array.from(ev.target.files ?? []))}
                />
            </Form.Field>
            {notice && <div className="mx_CustomEmojiTab_notice">{notice}</div>}
            {error && <div className="mx_CustomEmojiTab_error">{error}</div>}
            <div>
                <Button kind="primary" onClick={() => void onAdd()} disabled={busy}>
                    {_t("settings|custom_emoji|add")}
                </Button>
            </div>
        </Form.Root>
    );
}

/**
 * Settings tab listing all custom emoji available to the user, with upload,
 * edit and delete for the user's own pack.
 */
export default function CustomEmojiUserSettingsTab(): JSX.Element {
    useCustomEmojiStoreUpdate();

    const myEmoji = customEmojiStore.getUserEmojiItems();
    const sharedPacks = customEmojiStore.getSharedEmojiPacks();

    return (
        <SettingsTab>
            <SettingsSection
                heading={_t("settings|custom_emoji|my_title")}
                subHeading={_t("settings|custom_emoji|my_subheading")}
            >
                <AddEmojiForm />
                {myEmoji.length === 0 ? (
                    <p>{_t("settings|custom_emoji|empty")}</p>
                ) : (
                    myEmoji.map((item) => <MyEmojiRow key={item.shortcode} item={item} />)
                )}
            </SettingsSection>
            <SettingsSection
                heading={_t("settings|custom_emoji|shared_title")}
                subHeading={_t("settings|custom_emoji|shared_subheading")}
            >
                {sharedPacks.length === 0 ? (
                    <p>{_t("settings|custom_emoji|no_shared")}</p>
                ) : (
                    sharedPacks.map((pack) => (
                        <SettingsSubsection
                            key={`${pack.roomId ?? "global"}-${pack.source}`}
                            heading={
                                pack.roomId
                                    ? MatrixClientPeg.safeGet().getRoom(pack.roomId)?.name ?? pack.roomId
                                    : pack.source
                            }
                        >
                            {pack.images.map((item) => (
                                <div className="mx_CustomEmojiTab_row" key={item.shortcode}>
                                    <EmojiPreview item={item} />
                                    <div className="mx_CustomEmojiTab_details">
                                        <div className="mx_CustomEmojiTab_shortcode">
                                            :{item.shortcode}:
                                        </div>
                                        {item.body && (
                                            <div className="mx_CustomEmojiTab_body">{item.body}</div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </SettingsSubsection>
                    ))
                )}
            </SettingsSection>
        </SettingsTab>
    );
}