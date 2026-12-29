// ============================================================
// Modal Context
// ============================================================
// Manages state for every modal except the confirm dialog and detail popup
// (see ConfirmModalContext and DetailModalContext), so modal open/close doesn't re-render
// the entire app tree — only components subscribed to ModalContext.

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';

const ModalContext = createContext(null);

export const useModal = () => {
    const context = useContext(ModalContext);
    if (!context) {
        throw new Error('useModal must be used within ModalProvider');
    }
    return context;
};

export const ModalProvider = ({ children }) => {
    // Custom Feature Modal
    const [showCustomFeatureModal, setShowCustomFeatureModal] = useState(false);
    const [customFeature, setCustomFeature] = useState({
        name: '',
        category: 'Custom',
        prerequisites: '',
        frequency: '',
        trigger: '',
        target: '',
        effect: ''
    });

    // Custom Move Modal
    const [showCustomMoveModal, setShowCustomMoveModal] = useState(false);
    const [customMove, setCustomMove] = useState({
        name: '',
        type: 'Normal',
        category: 'Physical',
        frequency: 'At-Will',
        damage: '',
        range: 'Melee',
        effect: '',
        description: '',
        source: 'custom'
    });
    const [customMoveForPokemon, setCustomMoveForPokemon] = useState(null);

    // Opens the Custom Move modal for a given Pokémon, resetting stale field values
    // left over from the last move that was created (customMove is otherwise shared
    // context state, so without this reset the form would silently carry over the
    // previous move's type/category/damage/etc.).
    const openCustomMoveModal = useCallback((pokemonId, prefillName = '') => {
        setCustomMove({
            name: prefillName,
            type: 'Normal',
            category: 'Physical',
            frequency: 'At-Will',
            damage: '',
            range: 'Melee',
            effect: '',
            description: '',
            source: 'custom'
        });
        setCustomMoveForPokemon(pokemonId);
        setShowCustomMoveModal(true);
    }, []);

    // Custom Species Modal
    const [showCustomSpeciesModal, setShowCustomSpeciesModal] = useState(false);
    const [editingCustomSpeciesId, setEditingCustomSpeciesId] = useState(null);

    // Custom Origin Modal
    const [showCustomOriginModal, setShowCustomOriginModal] = useState(false);
    const [editingCustomOriginId, setEditingCustomOriginId] = useState(null);

    // Move Learning Modal
    const [showMoveLearnModal, setShowMoveLearnModal] = useState(false);
    const [moveLearnData, setMoveLearnData] = useState(null);
    const [pendingMoveLearn, setPendingMoveLearn] = useState([]);

    // Card Export Modal
    const [showCardModal, setShowCardModal] = useState(false);
    const [cardType, setCardType] = useState('trainer');
    const [selectedCardPokemon, setSelectedCardPokemon] = useState(null);

    // Bulk EXP Modal
    const [showBulkHonorsModal, setShowBulkHonorsModal] = useState(false);

    // Comparison Modal
    const [showComparisonModal, setShowComparisonModal] = useState(false);
    const [comparisonIds, setComparisonIds] = useState([]);

    const openComparison = useCallback((id1, id2) => {
        setComparisonIds([id1, id2]);
        setShowComparisonModal(true);
    }, []);

    const closeComparison = useCallback(() => {
        setShowComparisonModal(false);
        setComparisonIds([]);
    }, []);

    // Save/Load Modal
    const [showSaveLoadModal, setShowSaveLoadModal] = useState(false);
    const openSaveLoadModal  = useCallback(() => setShowSaveLoadModal(true),  []);
    const closeSaveLoadModal = useCallback(() => setShowSaveLoadModal(false), []);

    // Print Sheet Modal
    const [showPrintSheetModal, setShowPrintSheetModal] = useState(false);
    const openPrintSheet  = useCallback(() => setShowPrintSheetModal(true),  []);
    const closePrintSheet = useCallback(() => setShowPrintSheetModal(false), []);

    const value = useMemo(() => ({
        // Custom Feature Modal
        showCustomFeatureModal,
        setShowCustomFeatureModal,
        customFeature,
        setCustomFeature,

        // Custom Move Modal
        showCustomMoveModal,
        setShowCustomMoveModal,
        customMove,
        setCustomMove,
        customMoveForPokemon,
        openCustomMoveModal,

        // Custom Species Modal
        showCustomSpeciesModal,
        setShowCustomSpeciesModal,
        editingCustomSpeciesId,
        setEditingCustomSpeciesId,

        // Custom Origin Modal
        showCustomOriginModal,
        setShowCustomOriginModal,
        editingCustomOriginId,
        setEditingCustomOriginId,

        // Move Learning Modal
        showMoveLearnModal,
        setShowMoveLearnModal,
        moveLearnData,
        setMoveLearnData,
        pendingMoveLearn,
        setPendingMoveLearn,

        // Card Export Modal
        showCardModal,
        setShowCardModal,
        cardType,
        setCardType,
        selectedCardPokemon,
        setSelectedCardPokemon,

        // Bulk EXP Modal
        showBulkHonorsModal,
        setShowBulkHonorsModal,

        // Comparison Modal
        showComparisonModal,
        comparisonIds,
        openComparison,
        closeComparison,

        // Save/Load Modal
        showSaveLoadModal,
        openSaveLoadModal,
        closeSaveLoadModal,

        // Print Sheet Modal
        showPrintSheetModal,
        openPrintSheet,
        closePrintSheet
    }), [
        showCustomFeatureModal, setShowCustomFeatureModal, customFeature, setCustomFeature,
        showCustomMoveModal, setShowCustomMoveModal, customMove, setCustomMove, customMoveForPokemon,
        openCustomMoveModal, showCustomSpeciesModal, setShowCustomSpeciesModal,
        editingCustomSpeciesId, setEditingCustomSpeciesId, showCustomOriginModal,
        setShowCustomOriginModal, editingCustomOriginId, setEditingCustomOriginId,
        showMoveLearnModal, setShowMoveLearnModal, moveLearnData, setMoveLearnData, pendingMoveLearn,
        setPendingMoveLearn, showCardModal, setShowCardModal, cardType, setCardType,
        selectedCardPokemon, setSelectedCardPokemon, showBulkHonorsModal, setShowBulkHonorsModal,
        showComparisonModal, comparisonIds, openComparison, closeComparison, showSaveLoadModal,
        openSaveLoadModal, closeSaveLoadModal, showPrintSheetModal, openPrintSheet, closePrintSheet
    ]);

    return (
        <ModalContext.Provider value={value}>
            {children}
        </ModalContext.Provider>
    );
};

export default ModalContext;
