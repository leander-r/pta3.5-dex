import { useState, useEffect } from 'react';

const UNDO_WINDOW_MS = 8000;

/**
 * One-step undo for a value that other code changes. Call `track()` right before the
 * change; while `canUndo` is true, `before` holds the value to go back to. Comparing the
 * value before and after (instead of replaying the action backwards) stays correct when
 * the action was clamped at a limit.
 * `subject` names what the value belongs to, so an undo is never offered for something else.
 */
const useUndo = (value, subject) => {
    const [saved, setSaved] = useState(null);

    useEffect(() => {
        if (!saved) return;
        const timer = setTimeout(() => setSaved(null), UNDO_WINDOW_MS);
        return () => clearTimeout(timer);
    }, [saved]);

    return {
        track: () => setSaved({ value, subject }),
        canUndo: !!saved && saved.subject === subject && saved.value !== value,
        before: saved?.value,
        clear: () => setSaved(null)
    };
};

export default useUndo;
