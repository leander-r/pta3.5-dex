// ============================================================
// UI Context
// ============================================================
// Core app shell state: navigation, save indicator,
// level-up notifications, and Pokemon edit view.

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';

const UIContext = createContext(null);

export const useUI = () => {
    const context = useContext(UIContext);
    if (!context) {
        throw new Error('useUI must be used within UIProvider');
    }
    return context;
};

export const UIProvider = ({ children }) => {
    // Navigation & UI State
    const [activeTab, setActiveTab] = useState('trainer');

    // Save Indicator State
    const [showSaveIndicator, setShowSaveIndicator] = useState(false);
    const [isAutoSave, setIsAutoSave] = useState(false);
    const [lastSaveTime, setLastSaveTime] = useState(null);

    // Level Up Notification
    const [levelUpNotification, setLevelUpNotification] = useState(null);

    // Pokemon Edit State
    const [editingPokemon, setEditingPokemon] = useState(null);
    const [pokemonView, setPokemonView] = useState('party');

    // One-time request to show an entry in Quick Reference; ReferenceTab clears it once shown
    const [referenceTarget, setReferenceTarget] = useState(null);
    const openReference = useCallback((section, name) => {
        setReferenceTarget({ section, name });
        setActiveTab('reference');
    }, []);

    // Show save indicator
    const triggerSaveIndicator = useCallback((isAuto = false) => {
        setIsAutoSave(isAuto);
        setLastSaveTime(new Date());
        setShowSaveIndicator(true);
        setTimeout(() => setShowSaveIndicator(false), 2000);
    }, []);

    // Show level up notification
    const showLevelUpNotification = useCallback((notification) => {
        setLevelUpNotification(notification);
        setTimeout(() => setLevelUpNotification(null), 5000);
    }, []);

    const value = useMemo(() => ({
        // Navigation
        activeTab,
        setActiveTab,
        referenceTarget,
        setReferenceTarget,
        openReference,

        // Save Indicator
        showSaveIndicator,
        isAutoSave,
        lastSaveTime,
        triggerSaveIndicator,

        // Level Up Notification
        levelUpNotification,
        showLevelUpNotification,

        // Pokemon View State
        editingPokemon,
        setEditingPokemon,
        pokemonView,
        setPokemonView
    }), [
        activeTab, setActiveTab, referenceTarget, setReferenceTarget, openReference, showSaveIndicator, isAutoSave, lastSaveTime, triggerSaveIndicator,
        levelUpNotification, showLevelUpNotification, editingPokemon, setEditingPokemon, pokemonView,
        setPokemonView
    ]);

    return (
        <UIContext.Provider value={value}>
            {children}
        </UIContext.Provider>
    );
};

export default UIContext;
