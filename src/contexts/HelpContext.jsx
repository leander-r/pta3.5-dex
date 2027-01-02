// ============================================================
// Help Context
// ============================================================
// Help topics, Getting Started and the Help Hub. Separate from UIContext because
// most panels only need the stable showHelp callback.

import { createContext, useContext, useState, useCallback, useMemo } from 'react';

const HelpContext = createContext(null);

export const useHelp = () => {
    const context = useContext(HelpContext);
    if (!context) {
        throw new Error('useHelp must be used within HelpProvider');
    }
    return context;
};

export const HelpProvider = ({ children }) => {
    // Help Modal State
    const [helpTopic, setHelpTopic] = useState(null);
    const showHelp  = useCallback((topic) => setHelpTopic(topic), []);
    const closeHelp = useCallback(() => setHelpTopic(null), []);

    // Getting Started / Help Hub modal state (mobile-reachable entry points, see Header)
    const [showGettingStarted, setShowGettingStarted] = useState(false);
    const [showHelpHub, setShowHelpHub] = useState(false);
    const openGettingStarted  = useCallback(() => setShowGettingStarted(true), []);
    const closeGettingStarted = useCallback(() => setShowGettingStarted(false), []);
    const openHelpHub  = useCallback(() => setShowHelpHub(true), []);
    const closeHelpHub = useCallback(() => setShowHelpHub(false), []);

    const value = useMemo(() => ({
        helpTopic,
        showHelp,
        closeHelp,
        showGettingStarted,
        openGettingStarted,
        closeGettingStarted,
        showHelpHub,
        openHelpHub,
        closeHelpHub
    }), [helpTopic, showHelp, closeHelp, showGettingStarted, openGettingStarted, closeGettingStarted, showHelpHub, openHelpHub, closeHelpHub]);

    return (
        <HelpContext.Provider value={value}>
            {children}
        </HelpContext.Provider>
    );
};

export default HelpContext;
