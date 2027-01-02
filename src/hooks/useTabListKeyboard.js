// ============================================================
// useTabListKeyboard
// ============================================================
// Arrow-key navigation for a `role="tablist"` container, per the WAI-ARIA
// Tabs authoring pattern: Left/Right (and Home/End) move focus among the
// `role="tab"` children and activate the one focused (automatic activation
// — safe here since every tab switch in this app is a cheap visibility
// toggle, not an expensive load). Pair with roving tabindex on each tab
// button (`tabIndex={selected ? 0 : -1}`) so Tab/Shift+Tab skip past the
// tablist in one stop, as AT users expect, instead of stopping on every tab.

const ARROW_KEYS = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];

export default function useTabListKeyboard() {
    const onKeyDown = (e) => {
        if (!ARROW_KEYS.includes(e.key)) return;
        const tabs = Array.from(e.currentTarget.querySelectorAll('[role="tab"]:not(:disabled)'));
        if (tabs.length === 0) return;

        const currentIndex = tabs.indexOf(document.activeElement);
        let nextIndex;
        if (e.key === 'Home') nextIndex = 0;
        else if (e.key === 'End') nextIndex = tabs.length - 1;
        else if (e.key === 'ArrowRight') nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % tabs.length;
        else nextIndex = currentIndex < 0 ? tabs.length - 1 : (currentIndex - 1 + tabs.length) % tabs.length;

        e.preventDefault();
        const nextTab = tabs[nextIndex];
        nextTab.focus();
        nextTab.click();
    };

    return onKeyDown;
}
