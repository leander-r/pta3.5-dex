import toast from './toast.js';

/**
 * Whole number from a text input, kept within [min, max]. Says so when a number had to
 * be changed; otherwise the field just shows something other than what was typed, which
 * a screen reader user would not notice.
 */
export const clampInput = (raw, min, max, label) => {
    const typed = parseInt(raw, 10);
    if (Number.isNaN(typed)) return min;
    const value = Math.max(min, Math.min(max, typed));
    if (value !== typed) toast.info(`${label} must be between ${min} and ${max}, so it was set to ${value}.`);
    return value;
};
