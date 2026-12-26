"use server";
import { z } from "zod";
import { verifiedWorkspaceActor } from "@/lib/workspace/membership-service";
import { selectWorkspaceCookie } from "./workspace-selection";
import { workspaceNameSchema } from "@/lib/workspace/management";
import { workspaceClient } from "@/lib/workspace/query";
import { AVATAR_BUCKET, AVATAR_MAX_BYTES, avatarUrl, isOwnAvatarPath, newAvatarPath, sniffAvatarType } from "@/lib/profile/avatar";
export type SettingsResult = { ok: boolean; message: string };
export async function updateCustomerName(
  expectedUserId: string,
  name: string,
): Promise<SettingsResult> {
  const parsed = z.string().trim().max(100).safeParse(name);
  if (!parsed.success)
    return { ok: false, message: "Use a name of up to 100 characters." };
  try {
    const { user, supabase } = await verifiedWorkspaceActor();
    if (user.id !== expectedUserId)
      return {
        ok: false,
        message: "Your account changed. Reopen account settings.",
      };
    const { data, error } = await supabase
      .from("profiles")
      .update({ display_name: parsed.data || null })
      .eq("user_id", user.id)
      .select("user_id")
      .single();
    return error || !data
      ? { ok: false, message: "Your name could not be saved. Try again." }
      : { ok: true, message: "Name saved." };
  } catch {
    return { ok: false, message: "Your name could not be saved. Try again." };
  }
}
export async function renameWorkspace(
  companyId: string,
  name: string,
): Promise<SettingsResult> {
  const parsed = workspaceNameSchema.safeParse(name);
  if (!z.uuid().safeParse(companyId).success || !parsed.success)
    return {
      ok: false,
      message: "Enter a workspace name of up to 100 characters.",
    };
  try {
    const { user, supabase } = await verifiedWorkspaceActor();
    const { data, error } = await supabase
      .from("companies")
      .update({ name: parsed.data })
      .eq("id", companyId)
      .eq("owner_user_id", user.id)
      .select("id")
      .single();
    return error || !data
      ? { ok: false, message: "Only the owner can rename this workspace." }
      : { ok: true, message: "Workspace renamed." };
  } catch {
    return { ok: false, message: "Workspace could not be renamed. Try again." };
  }
}
export async function switchCustomerWorkspace(
  companyId: string,
): Promise<SettingsResult> {
  if (!z.uuid().safeParse(companyId).success)
    return { ok: false, message: "Select a valid workspace." };
  try {
    if (!(await workspaceClient(companyId)))
      return {
        ok: false,
        message: "You no longer have access to this workspace.",
      };
    await selectWorkspaceCookie(companyId);
    return { ok: true, message: "Workspace selected." };
  } catch {
    return { ok: false, message: "Workspace could not be switched. Try again." };
  }
}

export type PhotoResult =
  | { ok: true; message: string; avatarUrl: string | null }
  | { ok: false; message: string };

/**
 * Saves a cropped, already-shrunk profile photo. The browser does the cropping;
 * this checks the bytes, stores a new file in the person's own folder (storage
 * policies refuse any other folder), points the profile at it and clears out
 * the previous file.
 */
export async function updateProfilePhoto(
  expectedUserId: string,
  form: FormData,
): Promise<PhotoResult> {
  const failed = { ok: false as const, message: "Your photo could not be saved. Try again." };
  const file = form.get("photo");
  if (!(file instanceof Blob) || file.size === 0)
    return { ok: false, message: "Choose a photo to upload." };
  if (file.size > AVATAR_MAX_BYTES)
    return { ok: false, message: "That photo is too large. Try a smaller image." };
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffAvatarType(bytes);
    if (!type) return { ok: false, message: "Use a JPEG, PNG or WebP photo." };
    const { user, supabase } = await verifiedWorkspaceActor();
    if (user.id !== expectedUserId)
      return { ok: false, message: "Your account changed. Reopen account settings." };
    const path = newAvatarPath(user.id, type);
    const bucket = supabase.storage.from(AVATAR_BUCKET);
    const upload = await bucket.upload(path, bytes, { contentType: type, cacheControl: "31536000", upsert: false });
    if (upload.error) return failed;
    const { data, error } = await supabase
      .from("profiles")
      .update({ avatar_path: path })
      .eq("user_id", user.id)
      .select("avatar_path")
      .single();
    if (error || !data) {
      await bucket.remove([path]).catch(() => null);
      return failed;
    }
    // Removing the photo in another tab deletes recent files too. If that ran
    // between the upload and the profile update, don't point at a missing file.
    const stored = await bucket.exists(path).catch(() => null);
    if (stored?.data === false) {
      await supabase.from("profiles").update({ avatar_path: null }).eq("user_id", user.id).eq("avatar_path", path);
      return { ok: false, message: "Your photo was removed while it saved. Upload it again." };
    }
    await clearOtherPhotos(supabase, user.id, path);
    return { ok: true, message: "Photo saved", avatarUrl: avatarUrl(path) };
  } catch {
    return failed;
  }
}

/** Removes the profile photo; initials show again everywhere. */
export async function removeProfilePhoto(expectedUserId: string): Promise<PhotoResult> {
  const failed = { ok: false as const, message: "Your photo could not be removed. Try again." };
  try {
    const { user, supabase } = await verifiedWorkspaceActor();
    if (user.id !== expectedUserId)
      return { ok: false, message: "Your account changed. Reopen account settings." };
    const { data, error } = await supabase
      .from("profiles")
      .update({ avatar_path: null })
      .eq("user_id", user.id)
      .select("user_id")
      .single();
    if (error || !data) return failed;
    await clearOtherPhotos(supabase, user.id, null, { includeRecent: true });
    return { ok: true, message: "Photo removed", avatarUrl: null };
  } catch {
    return failed;
  }
}

/**
 * Deletes files in the person's folder that are no longer in use. Also tidies
 * files left behind by an interrupted upload. Best effort: a leftover file is
 * harmless and the next change removes it.
 *
 * Two photo changes can overlap (two tabs, a double click). So the profile is
 * read again just before deleting and the photo it points at now is kept, and
 * files from the last few minutes are left for a later change to tidy, in case
 * another request is still about to select one of them. Removing a photo
 * deletes those recent files too, because the person expects it gone; an
 * upload still finishing in another tab then sees its file is gone and stops.
 */
async function clearOtherPhotos(
  supabase: Awaited<ReturnType<typeof verifiedWorkspaceActor>>["supabase"],
  userId: string,
  keep: string | null,
  { includeRecent = false }: { includeRecent?: boolean } = {},
) {
  try {
    const bucket = supabase.storage.from(AVATAR_BUCKET);
    const { data } = await bucket.list(userId, { limit: 100 });
    const current = await supabase.from("profiles").select("avatar_path").eq("user_id", userId).single();
    if (current.error) return;
    const inUse = new Set([keep, current.data?.avatar_path ?? null]);
    const cutoff = Date.now() - RECENT_PHOTO_MS;
    const stale = (data ?? [])
      .filter((file) => {
        const created = Date.parse(file.created_at ?? "");
        return includeRecent || (Number.isFinite(created) && created < cutoff);
      })
      .map((file) => `${userId}/${file.name}`)
      .filter((path) => !inUse.has(path) && isOwnAvatarPath(userId, path));
    if (stale.length) await bucket.remove(stale);
  } catch {
    /* Leftovers are cleared on the next change. */
  }
}

/** Files newer than this may belong to a photo change that is still running. */
const RECENT_PHOTO_MS = 5 * 60_000;
