// ============================================================
// AVATAR UTILITIES
// ============================================================

// Only self-contained base64 images. Remote URLs are refused so opening an imported
// file can't make the app contact a server of the file author's choosing, and the
// strict character set keeps a value from breaking out of the CSS url(...) sinks
// that the export cards use.
const DATA_IMAGE_RE = /^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+$/i;

export const isSafeAvatar = (avatar) => typeof avatar === 'string' && DATA_IMAGE_RE.test(avatar);

/** Returns the avatar if it is a safe embedded image no longer than maxLength, else ''. */
export const validateAvatar = (avatar, maxLength = Infinity) =>
    isSafeAvatar(avatar) && avatar.length <= maxLength ? avatar : '';

/**
 * The avatar to show, or '' to use the default. Cheap enough to run on every render;
 * ignores remote URLs left over from older imports, which the CSP blocks anyway.
 */
export const displayAvatar = (avatar) =>
    typeof avatar === 'string' && avatar.startsWith('data:image/') ? avatar : '';

const readAsDataURL = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error || new Error('Could not read file'));
    reader.onload = (e) => resolve(e.target.result);
    reader.readAsDataURL(file);
});

const loadImage = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Could not load image'));
    img.onload = () => resolve(img);
    img.src = src;
});

/**
 * Read an uploaded image as a data URL small enough to live in localStorage.
 * Rejects when the file can't be read or isn't a decodable image.
 * @param {File} file
 * @param {number} maxSize - max width/height in px (aspect ratio preserved)
 * @param {number} keepUnder - files at or below this many bytes are stored untouched,
 *   which keeps small animated GIFs animated
 */
export const readAvatarFile = async (file, maxSize = 150, keepUnder = 0) => {
    const original = await readAsDataURL(file);
    const img = await loadImage(original);
    if (file.size <= keepUnder && isSafeAvatar(original)) return original;

    const scale = Math.min(1, maxSize / Math.max(img.width, img.height, 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    // JPEG has no alpha channel, so anything that isn't already a JPEG goes to WebP
    // (browsers that can't encode WebP fall back to PNG, which also keeps transparency).
    return canvas.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp', 0.8);
};
