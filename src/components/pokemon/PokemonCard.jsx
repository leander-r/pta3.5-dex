// ============================================================
// Pokemon Card Component
// ============================================================

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { getTypeColor, getContrastTextColor } from '../../utils/typeUtils.js';
import { getActualStats, calculatePokemonHP, calculateSTAB } from '../../utils/dataUtils.js';
import { exportSinglePokemon, copyPokemonToClipboard } from '../../utils/exportUtils.js';
import toast from '../../utils/toast.js';
import { displayAvatar, readAvatarFile } from '../../utils/avatarUtils.js';
import { useGameData, useModal, usePokemonContext, useUI } from '../../contexts/index.js';
import { MAX_TOTAL_MOVES } from '../../data/constants.js';
import { STATUS_CONDITIONS } from '../../data/statusConditions.js';
import { getPokemonDisplayImage, getPokemonSprite } from '../../utils/pokemonSprite.js';
import { SPECIAL_FORM_INFO } from '../../data/specialForms.js';

import { HELP_BTN_STYLE } from '../common/helpBtnStyle.js';

const LOYALTY_INFO = [
    { level: 0, label: 'Hostile',  color: '#b71c1c', icon: '💢', desc: 'Constantly tries to escape. Ignores or attacks trainer. Disobeys in battle.' },
    { level: 1, label: 'Wary',     color: '#e65100', icon: '😒', desc: 'Unfriendly but not hostile. Occasionally ignores commands, chooses different moves.' },
    { level: 2, label: 'Neutral',  color: '#f57f17', icon: '😐', desc: 'Obedient but not close. Sees trainer as a means to food and shelter. Performs well in battle.' },
    { level: 3, label: 'Friendly', color: '#2e7d32', icon: '😊', desc: 'Obeys commands, protects allies. Values trainer as much as trainer values them.' },
    { level: 4, label: 'Bonded',   color: '#1565c0', icon: '💙', desc: 'Closest relationship — knows what trainer expects, very happy. Almost always acts optimally.' },
    { level: 5, label: 'Perfect',  color: '#6a1b9a', icon: '💜', desc: 'Perfect understanding. Proactive — almost acts without command. A rare, lifetime bond.' },
];

const PokemonCard = ({
    // Pokemon-specific props (must be passed per-card)
    pokemon,
    isEditing,
    setEditing,
    updatePokemon,
    restorePokemon,
    deletePokemon,
    isInParty,
    canMoveToParty,
    onMoveToParty,
    onMoveToReserve,
    onMoveUp,
    onMoveDown,
    canMoveUp,
    canMoveDown,
    // These props are kept for backward compatibility during migration
    evolvePokemon,
    devolvePokemon,
    // Drag-and-drop props
    isDragging,
    isDragOver,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    // Compare mode props
    compareMode,
    isCompareSelected,
    onToggleCompare
}) => {
    // Get shared state from contexts
    const { pokedex, pokedexLoading, GAME_DATA, customSpecies, setCustomSpecies, customMoves } = useGameData();
    const { showDetail, setShowCustomSpeciesModal, setEditingCustomSpeciesId, setShowMoveLearnModal, setMoveLearnData, showConfirm, openCustomMoveModal } = useModal();
    const { getEvolutionOptions, applySpeciesToPokemon } = usePokemonContext();
    const { showHelp } = useUI();
    const [editTab, setEditTab] = useState('info');
    const [speciesSearch, setSpeciesSearch] = useState('');
    const [speciesTypeFilter, setSpeciesTypeFilter] = useState('all');
    const [speciesSort, setSpeciesSort] = useState('name'); // 'name', 'bst-high', 'bst-low', 'id'
    const [showSpeciesDropdown, setShowSpeciesDropdown] = useState(false);
    // Move selection state
    const [moveSearch, setMoveSearch] = useState('');
    const [moveTypeFilter, setMoveTypeFilter] = useState('all');
    const [moveCategoryFilter, setMoveCategoryFilter] = useState('all');
    const [showMoveDropdown, setShowMoveDropdown] = useState(false);
    // Held item selection state
    const [heldItemSearch, setHeldItemSearch] = useState('');
    const [showHeldItemDropdown, setShowHeldItemDropdown] = useState(false);
    // Collapsed tile overflow menu (Move Up/Down/Party/Reserve)
    const [showTileMenu, setShowTileMenu] = useState(false);
    const tileMenuRef = useRef(null);
    // Regional form selection state
    const [showRegionalFormSelect, setShowRegionalFormSelect] = useState(false);
    const [pendingSpeciesData, setPendingSpeciesData] = useState(null);

    // Snapshot taken when editing opens — used to revert on Cancel.
    // Only captured once per edit session (not updated as the user types).
    const [snapshot, setSnapshot] = useState(null);
    const snapshotTaken = useRef(false);
    useEffect(() => {
        if (isEditing && !snapshotTaken.current) {
            snapshotTaken.current = true;
            setSnapshot({ ...pokemon });
        } else if (!isEditing) {
            snapshotTaken.current = false;
            setSnapshot(null);
        }
        // Intentionally omit `pokemon` — we want the state at edit-open, not on every change
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isEditing]);

    // Close the tile overflow menu on an outside click
    useEffect(() => {
        if (!showTileMenu) return;
        const handleOutsideClick = (e) => {
            if (tileMenuRef.current && !tileMenuRef.current.contains(e.target)) {
                setShowTileMenu(false);
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, [showTileMenu]);

    const actualStats = useMemo(() => getActualStats(pokemon), [pokemon]);
    const maxHP = useMemo(() => calculatePokemonHP(pokemon), [pokemon]);
    const currentHP = maxHP - (pokemon.currentDamage || 0);
    const stabBonus = useMemo(() => calculateSTAB(), []);

    // HB1 items list: Choice Band/Scarf/Specs also lock you into whatever move you just
    // used for 3 minutes once you attack — the app only tracks the flat stat bonus below,
    // not that lock-in (see the tooltip on the held-item chip).
    const HELD_ITEM_BONUSES = {
        'Choice Band': { atk: 2 }, 'Choice Scarf': { spd: 2 }, 'Choice Specs': { satk: 2 },
    };
    const tempBoosts = pokemon.tempStatBoosts || {};
    const heldBonuses = HELD_ITEM_BONUSES[pokemon.heldItem] || {};
    const permBonuses = pokemon.statBonuses || {};
    const hasAnyTempBoost = Object.values(tempBoosts).some(v => v > 0);

    const primaryType = pokemon.types?.[0] || 'Normal';
    const secondaryType = pokemon.types?.[1] || null;
    const primaryColor = getTypeColor(primaryType);
    const secondaryColor = secondaryType ? getTypeColor(secondaryType) : primaryColor;
    // For backwards compatibility
    const borderColor = primaryColor;

    // Pokemon type colors for filter chips
    const pokemonTypes = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'];

    // Calculate base stat total
    const getBaseStatTotal = (pokemon) => {
        if (!pokemon.baseStats) return 0;
        const stats = pokemon.baseStats;
        return (stats.hp || 0) + (stats.atk || 0) + (stats.def || 0) + (stats.satk || 0) + (stats.sdef || 0) + (stats.spd || 0);
    };

    // Filter and sort species for selection (includes custom species)
    const filteredSpecies = useMemo(() => {
        if (!pokedex) return [];

        // Combine pokedex with custom species
        let results = [...pokedex, ...(customSpecies || [])];

        // Apply type filter (check both base form and regional forms)
        if (speciesTypeFilter !== 'all') {
            results = results.filter(p => {
                // Check base form types
                const baseMatch = p.types && p.types.some(t => t.toLowerCase() === speciesTypeFilter.toLowerCase());
                if (baseMatch) return true;

                // Check regional form types
                if (p.regionalForms) {
                    return p.regionalForms.some(form =>
                        form.types && form.types.some(t => t.toLowerCase() === speciesTypeFilter.toLowerCase())
                    );
                }
                return false;
            });
        }

        // Apply search filter (check species name and regional form names)
        if (speciesSearch) {
            const search = speciesSearch.toLowerCase();
            results = results.filter(p => {
                // Check species name
                if (p.species.toLowerCase().includes(search)) return true;

                // Check regional form names (e.g., "Alolan", "Galarian")
                if (p.regionalForms) {
                    return p.regionalForms.some(form =>
                        form.name && form.name.toLowerCase().includes(search)
                    );
                }
                return false;
            });
        }

        // Apply sorting (custom species first when sorting by name)
        results.sort((a, b) => {
            // Custom species always come first
            if (a.isCustom && !b.isCustom) return -1;
            if (!a.isCustom && b.isCustom) return 1;

            switch (speciesSort) {
                case 'name':
                    return a.species.localeCompare(b.species);
                case 'bst-high':
                    return getBaseStatTotal(b) - getBaseStatTotal(a);
                case 'bst-low':
                    return getBaseStatTotal(a) - getBaseStatTotal(b);
                case 'id':
                    return (a.id || 0) - (b.id || 0);
                default:
                    return a.species.localeCompare(b.species);
            }
        });

        return results.slice(0, 50); // Increased limit
    }, [pokedex, customSpecies, speciesSearch, speciesTypeFilter, speciesSort]);

    // Filter held items for selection
    const filteredHeldItems = useMemo(() => {
        if (!GAME_DATA?.items) return [];
        let items = Object.entries(GAME_DATA.items);
        // Prefer items tagged as held/hold; if none, show all
        const heldItems = items.filter(([_, d]) =>
            typeof d.type === 'string' && /held|hold/i.test(d.type)
        );
        const sourceItems = heldItems.length > 0 ? heldItems : items;
        if (heldItemSearch) {
            const q = heldItemSearch.toLowerCase();
            return sourceItems.filter(([name, d]) =>
                name.toLowerCase().includes(q) || (d.effect || '').toLowerCase().includes(q)
            ).slice(0, 50);
        }
        return sourceItems.slice(0, 50);
    }, [heldItemSearch, GAME_DATA]);

    // Filter and sort moves for selection — merges the official catalog with the
    // shared custom-move catalog so a move created for one Pokémon can be taught
    // to any other Pokémon from this same search/browse panel.
    const filteredMoves = useMemo(() => {
        if (!GAME_DATA?.moves) return [];

        let moves = [
            ...Object.entries(GAME_DATA.moves),
            ...(customMoves || []).map(m => [m.name, { ...m, isCustom: true }])
        ];

        // Apply type filter
        if (moveTypeFilter !== 'all') {
            moves = moves.filter(([_, data]) =>
                data.type && data.type.toLowerCase() === moveTypeFilter.toLowerCase()
            );
        }

        // Apply category filter
        if (moveCategoryFilter !== 'all') {
            moves = moves.filter(([_, data]) =>
                data.category && data.category.toLowerCase() === moveCategoryFilter.toLowerCase()
            );
        }

        // Apply search filter
        if (moveSearch) {
            const search = moveSearch.toLowerCase();
            moves = moves.filter(([name, data]) =>
                name.toLowerCase().includes(search) ||
                (data.effect || '').toLowerCase().includes(search)
            );
        }

        // Sort alphabetically by name
        moves.sort((a, b) => a[0].localeCompare(b[0]));

        return moves.slice(0, 100);
    }, [moveSearch, moveTypeFilter, moveCategoryFilter, GAME_DATA, customMoves]);

    // Helper function to add a move to the pool
    const addMoveWithSource = (moveName, moveData, source) => {
        // Check if already knows move
        const alreadyKnows = pokemon.moves?.some(m =>
            m.name?.toLowerCase() === moveName?.toLowerCase()
        );
        if (alreadyKnows) {
            toast.warning(`${pokemon.name || pokemon.species} already knows ${moveName}!`);
            return;
        }

        // PTA3: single pool of MAX_TOTAL_MOVES (6) — show replacement modal when at limit
        if ((pokemon.moves?.length || 0) >= MAX_TOTAL_MOVES) {
            setMoveLearnData({
                pokemonId: pokemon.id,
                pokemonName: pokemon.name || pokemon.species,
                newMove: {
                    move: moveName,
                    type: moveData.type,
                    category: moveData.category,
                    damage: moveData.damage,
                    frequency: moveData.frequency,
                    range: moveData.range,
                    effect: moveData.effect,
                    description: moveData.description,
                    source: source
                },
                currentMoves: pokemon.moves || [],
                inParty: isInParty,
                source: source
            });
            setShowMoveLearnModal(true);
            return;
        }

        updatePokemon({
            moves: [...(pokemon.moves || []), {
                name: moveName,
                type: moveData.type,
                category: moveData.category,
                damage: moveData.damage,
                frequency: moveData.frequency,
                range: moveData.range,
                effect: moveData.effect,
                description: moveData.description,
                source: source
            }]
        });

        setMoveSearch('');
        setMoveTypeFilter('all');
        setMoveCategoryFilter('all');
    };

    const handleSelectSpecies = (speciesData) => {
        // Check if species has regional forms - let user choose
        if (speciesData.regionalForms && speciesData.regionalForms.length > 0) {
            setPendingSpeciesData(speciesData);
            setShowRegionalFormSelect(true);
            setShowSpeciesDropdown(false);
            return;
        }

        // No regional forms, apply directly
        applySpeciesForm(speciesData, null);
    };

    // Delegates to PokemonContext.applySpeciesToPokemon — the same function used by
    // RegionalFormModal — instead of reimplementing species/ability/move application
    // inline. The two used to diverge (this used to write pokemon.abilities/
    // availableAbilities as a flat array that nothing in this file ever read, and never
    // set pokemon.ability — the field the Info tab's ability dropdown actually uses).
    const applySpeciesForm = (speciesData, regionalForm) => {
        applySpeciesToPokemon(pokemon.id, speciesData, regionalForm);
        if (!pokemon.name || pokemon.name === 'New Pokémon') {
            updatePokemon({ name: speciesData.species });
        }
        setSpeciesSearch('');
        setShowSpeciesDropdown(false);
        setShowRegionalFormSelect(false);
        setPendingSpeciesData(null);
        setSpeciesTypeFilter('all');
    };

    // Collapsed view
    if (!isEditing) {
        const activeStatusConditions = STATUS_CONDITIONS.filter(c => pokemon.statusConditions?.[c.key]);
        const loyaltyLevel = pokemon.loyalty ?? 2;
        const loyaltyInfo = LOYALTY_INFO[loyaltyLevel] || LOYALTY_INFO[2];
        const hpRatio = currentHP / maxHP;
        const hpColor = hpRatio > 0.5 ? '#4caf50' : hpRatio > 0.25 ? '#ff9800' : '#f44336';

        return (
            <div
                className="pokemon-card pokemon-card-collapsed"
                draggable={!compareMode}
                onDragStart={!compareMode ? (e) => { e.dataTransfer.effectAllowed = 'move'; onDragStart?.(pokemon.id); } : undefined}
                onDragOver={!compareMode ? (e) => { e.preventDefault(); onDragOver?.(pokemon.id); } : undefined}
                onDrop={!compareMode ? (e) => { e.preventDefault(); onDrop?.(pokemon.id); } : undefined}
                onDragEnd={!compareMode ? () => onDragEnd?.() : undefined}
                style={{
                    borderLeft: `5px solid ${primaryColor}`,
                    borderRight: secondaryType ? `3px solid ${secondaryColor}` : 'none',
                    opacity: isDragging ? 0.4 : 1,
                    outline: isDragOver ? '2px dashed #667eea' : 'none',
                    transition: 'opacity 0.2s, outline 0.1s'
                }}
                onClick={() => { if (!compareMode) setEditing(true); }}
            >
                {/* Top-left overlay: drag grip handle or Compare checkbox */}
                <div style={{ position: 'absolute', top: '6px', left: '6px', zIndex: 2 }}>
                    {compareMode ? (
                        <input
                            type="checkbox"
                            checked={!!isCompareSelected}
                            onChange={() => onToggleCompare?.(pokemon.id)}
                            onClick={(e) => e.stopPropagation()}
                            title="Select for comparison"
                            style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                        />
                    ) : (
                        <span
                            title="Drag to reorder"
                            style={{ cursor: 'grab', fontSize: '14px', color: 'var(--text-muted, #aaa)', userSelect: 'none' }}
                        >
                            ⠿
                        </span>
                    )}
                </div>

                {/* Top-right overlay: overflow menu (reorder / party / reserve) */}
                {!compareMode && (
                    <div ref={tileMenuRef} style={{ position: 'absolute', top: '6px', right: '6px', zIndex: 2 }}>
                        <button
                            onClick={(e) => { e.stopPropagation(); setShowTileMenu(v => !v); }}
                            title="More actions"
                            style={{
                                width: '22px', height: '22px', border: 'none', borderRadius: '50%',
                                background: 'var(--collapsed-btn-bg)', color: 'var(--collapsed-btn-text)',
                                fontSize: '14px', fontWeight: 'bold', cursor: 'pointer', lineHeight: 1,
                                display: 'flex', alignItems: 'center', justifyContent: 'center'
                            }}
                        >
                            ⋮
                        </button>
                        {showTileMenu && (
                            <div style={tileMenuStyle} onClick={(e) => e.stopPropagation()}>
                                {canMoveUp && (
                                    <button onClick={() => { onMoveUp(); setShowTileMenu(false); }} style={tileMenuItemStyle} className="pokemon-tile-menu-item">
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <polyline points="18 15 12 9 6 15"></polyline>
                                        </svg>
                                        Move Up
                                    </button>
                                )}
                                {canMoveDown && (
                                    <button onClick={() => { onMoveDown(); setShowTileMenu(false); }} style={tileMenuItemStyle} className="pokemon-tile-menu-item">
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <polyline points="6 9 12 15 18 9"></polyline>
                                        </svg>
                                        Move Down
                                    </button>
                                )}
                                {isInParty ? (
                                    <button
                                        onClick={() => { onMoveToReserve && onMoveToReserve(); setShowTileMenu(false); }}
                                        style={{ ...tileMenuItemStyle, color: '#e65100' }}
                                        className="pokemon-tile-menu-item"
                                    >
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#e65100" strokeWidth="2">
                                            <path d="M5 12h14M12 5l7 7-7 7"/>
                                        </svg>
                                        Move to Reserve
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => { if (canMoveToParty) { onMoveToParty && onMoveToParty(); setShowTileMenu(false); } }}
                                        disabled={!canMoveToParty}
                                        title={canMoveToParty ? 'Move to Party' : 'Party is full (6/6)'}
                                        style={{
                                            ...tileMenuItemStyle,
                                            color: canMoveToParty ? '#2e7d32' : 'var(--collapsed-btn-text)',
                                            cursor: canMoveToParty ? 'pointer' : 'not-allowed',
                                            opacity: canMoveToParty ? 1 : 0.6
                                        }}
                                        className="pokemon-tile-menu-item"
                                    >
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={canMoveToParty ? '#2e7d32' : 'var(--collapsed-btn-text)'} strokeWidth="2">
                                            <path d="M19 12H5M12 19l-7-7 7-7"/>
                                        </svg>
                                        Move to Party
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* Avatar */}
                <div style={{
                    width: '60px',
                    height: '60px',
                    borderRadius: '50%',
                    background: `radial-gradient(circle at 38% 32%, rgba(255,255,255,0.3) 0%, ${primaryColor}88 50%, ${secondaryColor}ee 100%)`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    boxShadow: `0 2px 10px ${primaryColor}55`,
                    marginTop: '10px'
                }}>
                    {(() => {
                        const img = getPokemonDisplayImage(pokemon);
                        return img
                            ? <img src={img} alt="" style={{ width: '56px', height: '56px', objectFit: 'cover' }} />
                            : <span style={{ fontSize: '24px' }}>🔴</span>;
                    })()}
                </div>

                {/* Compact badge row: shiny / special form / held item / status / loyalty */}
                <div style={{ display: 'flex', gap: '4px', marginTop: '6px', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '100%' }}>
                    {pokemon.isShiny && (
                        <span title="Shiny Pokémon" style={{ fontSize: '12px' }}>✨</span>
                    )}
                    {pokemon.specialForm && SPECIAL_FORM_INFO[pokemon.specialForm] && (() => {
                        const sf = SPECIAL_FORM_INFO[pokemon.specialForm];
                        return (
                            <span
                                title={`${sf.label}${sf.desc ? ': ' + sf.desc : ''}`}
                                onClick={(e) => e.stopPropagation()}
                                style={{ fontSize: '12px' }}
                            >
                                {sf.icon}
                            </span>
                        );
                    })()}
                    {pokemon.heldItem && (() => {
                        const itemData = GAME_DATA?.items?.[pokemon.heldItem];
                        return (
                            <span
                                onClick={(e) => { e.stopPropagation(); if (showDetail && itemData) showDetail('item', pokemon.heldItem, itemData); }}
                                title={pokemon.heldItem}
                                style={{ fontSize: '12px', cursor: showDetail && itemData ? 'pointer' : 'default' }}
                            >
                                🎒
                            </span>
                        );
                    })()}
                    {activeStatusConditions.map(c => (
                        <span key={c.key} title={c.label} style={{ fontSize: '11px', cursor: 'help' }}>
                            {c.icon}
                        </span>
                    ))}
                    <span title={`${loyaltyInfo.label} loyalty`} style={{ fontSize: '11px', cursor: 'help' }}>
                        {loyaltyInfo.icon}
                    </span>
                </div>

                {/* Name */}
                <div style={{
                    fontWeight: 'bold', fontSize: '14px', marginTop: '4px', maxWidth: '100%',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                }}>
                    {pokemon.name || pokemon.species || 'Unknown'}
                </div>

                {/* Primary type badge */}
                <span style={{
                    marginTop: '4px',
                    padding: '2px 8px',
                    borderRadius: '10px',
                    background: primaryColor,
                    color: getContrastTextColor(primaryColor),
                    fontSize: '10px',
                    fontWeight: 'bold'
                }}>
                    {primaryType}
                </span>

                {/* HP bar */}
                <div style={{ width: '100%', marginTop: '8px' }}>
                    <div style={{ height: '6px', background: 'var(--collapsed-hp-track)', borderRadius: '3px', overflow: 'hidden' }}>
                        <div style={{
                            width: `${Math.max(0, Math.min(100, hpRatio * 100))}%`,
                            height: '100%',
                            background: hpColor,
                            transition: 'width 0.3s ease'
                        }} />
                    </div>
                    <div style={{ fontSize: '10px', fontWeight: 'bold', textAlign: 'center', marginTop: '2px', color: hpColor }}>
                        {currentHP}/{maxHP}
                    </div>
                </div>
            </div>
        );
    }

    // Expanded/Editing view
    return (
        <div
            className="pokemon-card pokemon-card-expanded"
            style={{
                borderLeft: `5px solid ${primaryColor}`,
                borderRight: secondaryType ? `3px solid ${secondaryColor}` : 'none',
                gridColumn: '1 / -1'
            }}
        >
            {/* Header */}
            <div style={{
                background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`,
                padding: '15px',
                color: 'white'
            }}>
                <div className="pokemon-expanded-header">
                    <div className="pokemon-expanded-header-left">
                        <input
                            type="text"
                            value={pokemon.name || ''}
                            onChange={(e) => updatePokemon({ name: e.target.value })}
                            placeholder="Nickname"
                            className="pokemon-expanded-nickname"
                            style={{
                                background: 'rgba(255,255,255,0.2)',
                                border: 'none',
                                borderRadius: '6px',
                                padding: '8px 12px',
                                color: 'white',
                                fontSize: '16px',
                                fontWeight: 'bold',
                            }}
                        />
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                        <button
                            onClick={() => {
                                if (snapshot && restorePokemon) {
                                    restorePokemon(snapshot);
                                }
                                setEditing(false);
                            }}
                            style={{
                                background: 'rgba(0,0,0,0.25)',
                                border: '1px solid rgba(255,255,255,0.3)',
                                borderRadius: '6px',
                                padding: '8px 12px',
                                color: 'white',
                                cursor: 'pointer'
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={() => setEditing(false)}
                            style={{
                                background: 'rgba(255,255,255,0.2)',
                                border: 'none',
                                borderRadius: '6px',
                                padding: '8px 12px',
                                color: 'white',
                                cursor: 'pointer'
                            }}
                        >
                            Done
                        </button>
                    </div>
                </div>
            </div>

            {/* Edit Tabs */}
            <div className="tabs pokemon-card-tabs" style={{ padding: '0 15px' }}>
                {['info', 'stats', 'moves', 'skills', 'evolution'].map(tab => (
                    <button
                        key={tab}
                        className={`tab ${editTab === tab ? 'active' : ''}`}
                        onClick={() => setEditTab(tab)}
                        style={{ textTransform: 'capitalize' }}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            <div style={{ padding: '15px' }}>
                {editTab === 'info' && (
                    <div>
                        {/* Species Selection */}
                        <div style={{ marginBottom: '15px' }}>
                            <label style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '4px', display: 'block' }}>
                                Species
                            </label>
                            <div style={{ position: 'relative' }}>
                                {/* Search Input */}
                                <div style={{ position: 'relative' }}>
                                    <input
                                        type="text"
                                        value={speciesSearch || (showSpeciesDropdown ? '' : pokemon.species) || ''}
                                        onChange={(e) => {
                                            setSpeciesSearch(e.target.value);
                                            setShowSpeciesDropdown(true);
                                        }}
                                        onFocus={() => setShowSpeciesDropdown(true)}
                                        placeholder="Search species by name..."
                                        style={{
                                            width: '100%',
                                            padding: '10px',
                                            paddingRight: speciesSearch ? '32px' : '10px',
                                            borderRadius: '6px',
                                            border: showSpeciesDropdown ? '2px solid #667eea' : '1px solid var(--species-input-border)',
                                            boxSizing: 'border-box',
                                            background: 'var(--species-dropdown-bg)',
                                            color: 'var(--text-primary)'
                                        }}
                                    />
                                    {speciesSearch && (
                                        <button
                                            onClick={() => setSpeciesSearch('')}
                                            style={{
                                                position: 'absolute',
                                                right: '8px',
                                                top: '50%',
                                                transform: 'translateY(-50%)',
                                                background: 'var(--species-muted-text)',
                                                color: 'white',
                                                border: 'none',
                                                borderRadius: '50%',
                                                width: '20px',
                                                height: '20px',
                                                cursor: 'pointer',
                                                fontSize: '12px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center'
                                            }}
                                            aria-label="Clear species search"
                                        >✕</button>
                                    )}
                                </div>

                                {/* Species Dropdown */}
                                {showSpeciesDropdown && (
                                    <div style={{
                                        position: 'absolute',
                                        top: '100%',
                                        left: 0,
                                        right: 0,
                                        background: 'var(--species-dropdown-bg)',
                                        border: '2px solid #667eea',
                                        borderTop: 'none',
                                        borderRadius: '0 0 8px 8px',
                                        zIndex: 100,
                                        boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
                                    }}>
                                        {/* Filter & Sort Controls */}
                                        <div style={{
                                            padding: '10px',
                                            background: 'var(--species-filter-bg)',
                                            borderBottom: '1px solid var(--species-border)'
                                        }}>
                                            {/* Type Filter Chips */}
                                            <div style={{ marginBottom: '8px' }}>
                                                <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--species-label-text)', marginBottom: '4px' }}>Filter by Type:</div>
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                                    <button
                                                        onClick={() => setSpeciesTypeFilter('all')}
                                                        style={{
                                                            padding: '4px 8px',
                                                            borderRadius: '12px',
                                                            border: 'none',
                                                            background: speciesTypeFilter === 'all' ? '#667eea' : 'var(--species-filter-inactive)',
                                                            color: speciesTypeFilter === 'all' ? 'white' : 'var(--species-label-text)',
                                                            fontSize: '10px',
                                                            fontWeight: 'bold',
                                                            cursor: 'pointer'
                                                        }}
                                                    >All</button>
                                                    {pokemonTypes.map(type => (
                                                        <button
                                                            key={type}
                                                            onClick={() => setSpeciesTypeFilter(type)}
                                                            style={{
                                                                padding: '4px 8px',
                                                                borderRadius: '12px',
                                                                border: 'none',
                                                                background: speciesTypeFilter === type ? getTypeColor(type) : 'var(--species-filter-inactive)',
                                                                color: speciesTypeFilter === type ? 'white' : 'var(--species-label-text)',
                                                                fontSize: '10px',
                                                                fontWeight: 'bold',
                                                                cursor: 'pointer'
                                                            }}
                                                        >{type}</button>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Sort Controls */}
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'space-between' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--species-label-text)' }}>Sort:</span>
                                                    <select
                                                        value={speciesSort}
                                                        onChange={(e) => setSpeciesSort(e.target.value)}
                                                        style={{
                                                            padding: '4px 8px',
                                                            borderRadius: '4px',
                                                            border: '1px solid var(--species-input-border)',
                                                            fontSize: '12px',
                                                            cursor: 'pointer',
                                                            background: 'var(--species-dropdown-bg)',
                                                            color: 'var(--text-primary)'
                                                        }}
                                                    >
                                                        <option value="name">Name (A-Z)</option>
                                                        <option value="id">Dex Number</option>
                                                        <option value="bst-high">BST (High → Low)</option>
                                                        <option value="bst-low">BST (Low → High)</option>
                                                    </select>
                                                </div>
                                                <span style={{ fontSize: '11px', color: 'var(--species-muted-text)' }}>
                                                    {filteredSpecies.length} results
                                                </span>
                                            </div>
                                        </div>

                                        {/* Species List */}
                                        <div style={{ maxHeight: '250px', overflowY: 'auto' }}>
                                            {pokedexLoading ? (
                                                <div style={{ padding: '30px', textAlign: 'center', color: 'var(--species-muted-text)' }}>
                                                    <div style={{
                                                        width: '24px',
                                                        height: '24px',
                                                        border: '3px solid var(--border-light)',
                                                        borderTopColor: '#667eea',
                                                        borderRadius: '50%',
                                                        animation: 'spin 1s linear infinite',
                                                        margin: '0 auto 10px'
                                                    }} />
                                                    <div style={{ fontSize: '12px' }}>Loading Pokédex...</div>
                                                </div>
                                            ) : filteredSpecies.length > 0 ? (
                                                filteredSpecies.map(sp => {
                                                    const hasRegionalForms = sp.regionalForms && sp.regionalForms.length > 0;
                                                    // Get all unique types from regional forms
                                                    const regionalTypes = hasRegionalForms
                                                        ? [...new Set(sp.regionalForms.flatMap(f => f.types || []))]
                                                            .filter(t => !sp.types?.includes(t))
                                                        : [];

                                                    return (
                                                        <div
                                                            key={sp.id}
                                                            onClick={() => handleSelectSpecies(sp)}
                                                            className="species-list-item"
                                                            style={{
                                                                padding: '10px 12px',
                                                                cursor: 'pointer',
                                                                borderBottom: '1px solid var(--species-border)',
                                                                display: 'flex',
                                                                justifyContent: 'space-between',
                                                                alignItems: 'center',
                                                                transition: 'background 0.15s'
                                                            }}
                                                            onMouseEnter={(e) => e.currentTarget.style.background = 'var(--species-hover-bg)'}
                                                            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                                        >
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                <div style={{
                                                                    width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0, overflow: 'hidden',
                                                                    background: 'linear-gradient(135deg, #667eea, #764ba2)',
                                                                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px'
                                                                }}>
                                                                    {getPokemonDisplayImage(sp) ? (
                                                                        <img
                                                                            src={getPokemonDisplayImage(sp)}
                                                                            alt=""
                                                                            onError={(e) => { e.target.style.display = 'none'; }}
                                                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                                        />
                                                                    ) : '🔴'}
                                                                </div>
                                                                <span style={{ fontWeight: 'bold' }}>{sp.species}</span>
                                                                {sp.isCustom ? (
                                                                    <span style={{
                                                                        fontSize: '9px',
                                                                        color: 'white',
                                                                        background: '#667eea',
                                                                        padding: '1px 4px',
                                                                        borderRadius: '4px',
                                                                        fontWeight: 'bold'
                                                                    }}>
                                                                        Custom
                                                                    </span>
                                                                ) : (
                                                                    <span style={{ fontSize: '11px', color: 'var(--species-muted-text)' }}>
                                                                        #{sp.id || '???'}
                                                                    </span>
                                                                )}
                                                                {hasRegionalForms && (
                                                                    <span style={{ fontSize: '10px', color: '#9c27b0' }}>
                                                                        🌍
                                                                    </span>
                                                                )}
                                                                {/* Edit/Delete buttons for custom species */}
                                                                {sp.isCustom && setCustomSpecies && (
                                                                    <>
                                                                        <button
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                if (setEditingCustomSpeciesId) {
                                                                                    setEditingCustomSpeciesId(sp.id);
                                                                                }
                                                                                if (setShowCustomSpeciesModal) {
                                                                                    setShowCustomSpeciesModal(true);
                                                                                }
                                                                                setShowSpeciesDropdown(false);
                                                                            }}
                                                                            style={{
                                                                                padding: '1px 5px',
                                                                                background: '#667eea',
                                                                                color: 'white',
                                                                                border: 'none',
                                                                                borderRadius: '3px',
                                                                                fontSize: '9px',
                                                                                cursor: 'pointer',
                                                                                marginLeft: '4px'
                                                                            }}
                                                                            title="Edit custom species"
                                                                        >Edit</button>
                                                                        <button
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                showConfirm({
                                                                                    title: 'Delete Species',
                                                                                    message: `Delete custom species "${sp.species}"?`,
                                                                                    danger: true,
                                                                                    onConfirm: () => setCustomSpecies(prev => prev.filter(s => s.id !== sp.id))
                                                                                });
                                                                            }}
                                                                            style={{
                                                                                padding: '1px 5px',
                                                                                background: '#f44336',
                                                                                color: 'white',
                                                                                border: 'none',
                                                                                borderRadius: '3px',
                                                                                fontSize: '9px',
                                                                                cursor: 'pointer'
                                                                            }}
                                                                            title="Delete custom species"
                                                                            aria-label="Delete custom species"
                                                                        >×</button>
                                                                    </>
                                                                )}
                                                            </div>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                                                {sp.types?.map(t => (
                                                                    <span
                                                                        key={t}
                                                                        style={{
                                                                            padding: '2px 6px',
                                                                            background: getTypeColor(t),
                                                                            color: 'white',
                                                                            borderRadius: '8px',
                                                                            fontSize: '10px',
                                                                            fontWeight: 'bold'
                                                                        }}
                                                                    >{t}</span>
                                                                ))}
                                                                {regionalTypes.map(t => (
                                                                    <span
                                                                        key={`regional-${t}`}
                                                                        style={{
                                                                            padding: '2px 6px',
                                                                            background: getTypeColor(t),
                                                                            color: 'white',
                                                                            borderRadius: '8px',
                                                                            fontSize: '10px',
                                                                            fontWeight: 'bold',
                                                                            opacity: 0.6,
                                                                            border: '1px dashed white'
                                                                        }}
                                                                        title="Regional form type"
                                                                    >{t}</span>
                                                                ))}
                                                                <span style={{ fontSize: '10px', color: 'var(--species-muted-text)', marginLeft: '4px' }}>
                                                                    BST: {getBaseStatTotal(sp)}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                            ) : (
                                                <div style={{ padding: '20px', textAlign: 'center', color: 'var(--species-muted-text)' }}>
                                                    {speciesSearch || speciesTypeFilter !== 'all'
                                                        ? 'No Pokemon match your search/filter'
                                                        : 'Use filters or search to find Pokemon'}
                                                </div>
                                            )}
                                        </div>

                                        {/* Bottom Buttons */}
                                        <div style={{
                                            padding: '8px',
                                            borderTop: '1px solid var(--species-border)',
                                            background: 'var(--species-filter-bg)',
                                            display: 'flex',
                                            gap: '8px',
                                            justifyContent: 'center'
                                        }}>
                                            {setShowCustomSpeciesModal && (
                                                <button
                                                    onClick={() => {
                                                        setShowSpeciesDropdown(false);
                                                        setShowCustomSpeciesModal(true);
                                                    }}
                                                    style={{
                                                        padding: '6px 12px',
                                                        background: '#667eea',
                                                        color: 'white',
                                                        border: 'none',
                                                        borderRadius: '4px',
                                                        fontSize: '11px',
                                                        fontWeight: 'bold',
                                                        cursor: 'pointer'
                                                    }}
                                                >+ Custom Species</button>
                                            )}
                                            <button
                                                onClick={() => {
                                                    setShowSpeciesDropdown(false);
                                                    setSpeciesSearch('');
                                                    setSpeciesTypeFilter('all');
                                                }}
                                                style={{
                                                    padding: '6px 16px',
                                                    background: '#f44336',
                                                    color: 'white',
                                                    border: 'none',
                                                    borderRadius: '4px',
                                                    fontSize: '12px',
                                                    fontWeight: 'bold',
                                                    cursor: 'pointer'
                                                }}
                                            >Close</button>
                                        </div>
                                    </div>
                                )}

                                {/* Regional Form Selection Modal */}
                                {showRegionalFormSelect && pendingSpeciesData && (
                                    <div style={{
                                        position: 'absolute',
                                        top: '100%',
                                        left: 0,
                                        right: 0,
                                        background: 'var(--species-dropdown-bg)',
                                        border: '1px solid var(--species-input-border)',
                                        borderRadius: '8px',
                                        boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
                                        zIndex: 1001,
                                        marginTop: '4px'
                                    }}>
                                        <div style={{
                                            padding: '12px',
                                            borderBottom: '1px solid var(--species-border)',
                                            background: 'linear-gradient(135deg, #9c27b0, #7b1fa2)',
                                            borderRadius: '8px 8px 0 0',
                                            color: 'white'
                                        }}>
                                            <div style={{ fontWeight: 'bold', fontSize: '14px' }}>
                                                🌍 Choose Form for {pendingSpeciesData.species}
                                            </div>
                                            <div style={{ fontSize: '12px', opacity: 0.9 }}>
                                                This Pokémon has regional variants
                                            </div>
                                        </div>

                                        <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                                            {/* Normal Form */}
                                            <div
                                                onClick={() => applySpeciesForm(pendingSpeciesData, { isBase: true })}
                                                style={{
                                                    padding: '12px',
                                                    cursor: 'pointer',
                                                    borderBottom: '1px solid var(--species-border)',
                                                    transition: 'background 0.15s'
                                                }}
                                                onMouseEnter={(e) => e.currentTarget.style.background = 'var(--species-hover-bg)'}
                                                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                            >
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        <div style={{
                                                            width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0, overflow: 'hidden',
                                                            background: 'linear-gradient(135deg, #667eea, #764ba2)',
                                                            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px'
                                                        }}>
                                                            {getPokemonDisplayImage(pendingSpeciesData) ? (
                                                                <img
                                                                    src={getPokemonDisplayImage(pendingSpeciesData)}
                                                                    alt=""
                                                                    onError={(e) => { e.target.style.display = 'none'; }}
                                                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                                />
                                                            ) : '🔴'}
                                                        </div>
                                                        <span style={{ fontWeight: 'bold' }}>🔵 Normal Form</span>
                                                    </div>
                                                    <div style={{ display: 'flex', gap: '4px' }}>
                                                        {pendingSpeciesData.types?.map(t => (
                                                            <span
                                                                key={t}
                                                                style={{
                                                                    padding: '2px 6px',
                                                                    background: getTypeColor(t),
                                                                    color: 'white',
                                                                    borderRadius: '8px',
                                                                    fontSize: '10px',
                                                                    fontWeight: 'bold'
                                                                }}
                                                            >{t}</span>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Regional Forms */}
                                            {pendingSpeciesData.regionalForms.map((form, idx) => (
                                                <div
                                                    key={idx}
                                                    onClick={() => applySpeciesForm(pendingSpeciesData, form)}
                                                    style={{
                                                        padding: '12px',
                                                        cursor: 'pointer',
                                                        borderBottom: '1px solid var(--species-border)',
                                                        transition: 'background 0.15s'
                                                    }}
                                                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--species-regional-hover)'}
                                                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                                >
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                            <div style={{
                                                                width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0, overflow: 'hidden',
                                                                background: 'linear-gradient(135deg, #667eea, #764ba2)',
                                                                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px'
                                                            }}>
                                                                {(() => {
                                                                    const formSprite = getPokemonSprite({ species: pendingSpeciesData.species, regionalForm: form.name });
                                                                    return formSprite ? (
                                                                        <img
                                                                            src={formSprite}
                                                                            alt=""
                                                                            onError={(e) => { e.target.style.display = 'none'; }}
                                                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                                        />
                                                                    ) : '🔴';
                                                                })()}
                                                            </div>
                                                            <span style={{ fontWeight: 'bold' }}>🌴 {form.name} Form</span>
                                                        </div>
                                                        <div style={{ display: 'flex', gap: '4px' }}>
                                                            {form.types?.map(t => (
                                                                <span
                                                                    key={t}
                                                                    style={{
                                                                        padding: '2px 6px',
                                                                        background: getTypeColor(t),
                                                                        color: 'white',
                                                                        borderRadius: '8px',
                                                                        fontSize: '10px',
                                                                        fontWeight: 'bold'
                                                                    }}
                                                                >{t}</span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        {/* Cancel Button */}
                                        <div style={{
                                            padding: '8px',
                                            borderTop: '1px solid var(--species-border)',
                                            background: 'var(--species-filter-bg)',
                                            textAlign: 'center',
                                            borderRadius: '0 0 8px 8px'
                                        }}>
                                            <button
                                                onClick={() => {
                                                    setShowRegionalFormSelect(false);
                                                    setPendingSpeciesData(null);
                                                }}
                                                style={{
                                                    padding: '6px 16px',
                                                    background: '#f44336',
                                                    color: 'white',
                                                    border: 'none',
                                                    borderRadius: '4px',
                                                    fontSize: '12px',
                                                    fontWeight: 'bold',
                                                    cursor: 'pointer'
                                                }}
                                            >Cancel</button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Nature / Gender / Tera Type */}
                        <div className="detail-tile-grid" style={{ marginBottom: '15px' }}>
                            <div className="detail-tile" style={{ borderTop: '3px solid #667eea', alignItems: 'stretch' }}>
                                <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Nature</label>
                                <select
                                    value={pokemon.nature || 'Hardy'}
                                    onChange={(e) => updatePokemon({ nature: e.target.value })}
                                    style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #ddd' }}
                                >
                                    {Object.keys(GAME_DATA.natures || {}).map(nature => (
                                        <option key={nature} value={nature}>{nature}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="detail-tile" style={{ borderTop: '3px solid #667eea', alignItems: 'stretch' }}>
                                <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Gender</label>
                                <select
                                    value={pokemon.gender || ''}
                                    onChange={(e) => updatePokemon({ gender: e.target.value })}
                                    style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #ddd' }}
                                >
                                    <option value="">Unknown</option>
                                    <option value="male">Male ♂</option>
                                    <option value="female">Female ♀</option>
                                    <option value="genderless">Genderless ⚪</option>
                                </select>
                            </div>
                            <div className="detail-tile" style={{ borderTop: '3px solid #667eea', alignItems: 'stretch' }}>
                                <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Tera Type</label>
                                <select
                                    value={pokemon.teraType || ''}
                                    onChange={(e) => updatePokemon({ teraType: e.target.value })}
                                    style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #ddd' }}
                                >
                                    <option value="">None</option>
                                    {['Normal','Fire','Water','Electric','Grass','Ice','Fighting','Poison','Ground','Flying','Psychic','Bug','Rock','Ghost','Dragon','Dark','Steel','Fairy'].map(t => (
                                        <option key={t} value={t}>{t}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="detail-tile" style={{ borderTop: '3px solid #f9a825' }}>
                                <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Appearance</label>
                                <button
                                    onClick={() => updatePokemon({ isShiny: !pokemon.isShiny })}
                                    style={{
                                        padding: '6px 12px', borderRadius: '8px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold',
                                        background: pokemon.isShiny ? 'linear-gradient(135deg, #f9a825, #fdd835)' : 'var(--input-bg)',
                                        color: pokemon.isShiny ? '#333' : 'var(--text-muted)',
                                        border: pokemon.isShiny ? '2px solid #f9a825' : '1px solid var(--border-medium)'
                                    }}
                                >✨ {pokemon.isShiny ? 'Shiny' : 'Normal'}</button>
                                <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Cosmetic only</span>
                            </div>
                        </div>

                        {/* Loyalty */}
                        <div style={{ marginBottom: '15px' }}>
                            <label style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '6px', display: 'block' }}>Loyalty</label>
                            <div className="detail-tile-grid">
                                {LOYALTY_INFO.map(info => {
                                    const current = pokemon.loyalty ?? 2;
                                    const isSelected = current === info.level;
                                    return (
                                        <button
                                            key={info.level}
                                            onClick={() => updatePokemon({ loyalty: info.level })}
                                            title={info.desc}
                                            className="detail-tile"
                                            style={{
                                                cursor: 'pointer',
                                                border: isSelected ? `2px solid ${info.color}` : undefined,
                                                borderTop: `3px solid ${info.color}`,
                                                boxShadow: isSelected ? `0 4px 14px ${info.color}66` : undefined,
                                                color: isSelected ? info.color : undefined
                                            }}
                                        >
                                            <span style={{ fontSize: '20px' }}>{info.icon}</span>
                                            <span style={{ fontSize: '12px', fontWeight: 'bold' }}>{info.level} – {info.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                            {(() => {
                                const lvl = pokemon.loyalty ?? 2;
                                const info = LOYALTY_INFO[lvl] || LOYALTY_INFO[2];
                                return <p style={{ marginTop: '6px', fontSize: '11px', color: 'var(--text-muted)', fontStyle: 'italic' }}>{info.desc}</p>;
                            })()}
                            <details style={{ marginTop: '8px' }}>
                                <summary style={{ cursor: 'pointer', fontSize: '12px', color: 'var(--text-muted)', fontWeight: 'bold' }}>
                                    ▸ Ways to build loyalty
                                </summary>
                                <div style={{ marginTop: '6px', fontSize: '12px', padding: '10px', background: 'var(--input-bg)', borderRadius: '6px' }}>
                                    <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>Loyalty-building activities:</div>
                                    <ul style={{ margin: 0, paddingLeft: '16px', color: 'var(--text-muted)', lineHeight: 1.8 }}>
                                        <li>Physical affection — petting, grooming, polishing</li>
                                        <li>Play matching their nature — swimming, climbing, battling together</li>
                                        <li>Conversation and inclusion in roleplay</li>
                                        <li>Encouragement after failures</li>
                                        <li>Crafting accessories or items for them</li>
                                    </ul>
                                    <div style={{ fontWeight: 'bold', margin: '8px 0 4px' }}>What pushes a Pokémon to evolve?</div>
                                    <div style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
                                        PHB1 leaves this deliberately open — no fixed checklist. A Pokémon needs a great deal of emotion to urge evolution: sometimes confidence and happiness is enough, other times it's a moment of frustration or anger. A Pokémon with a good loyalty score will often evolve when it's ready with little else needed. It's a GM call in the moment, not a formula.
                                    </div>
                                    <div style={{ marginTop: '8px', fontStyle: 'italic', fontSize: '11px', color: 'var(--text-muted)' }}>
                                        Loyalty 5 specifically is GM-awarded for exceptional roleplay moments, not a checklist.
                                    </div>
                                </div>
                            </details>
                        </div>

                        {/* Special Form (Alpha / Totem / Titan) */}
                        <div style={{ marginBottom: '15px' }}>
                            <label style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '6px', display: 'block' }}>Special Form</label>
                            <div className="detail-tile-grid">
                                {[{ id: null, label: 'Normal', icon: '—', color: '#607d8b', desc: 'Standard Pokémon encounter.' },
                                  { id: 'alpha',    ...SPECIAL_FORM_INFO.alpha },
                                  { id: 'totem',    ...SPECIAL_FORM_INFO.totem },
                                  { id: 'titan',    ...SPECIAL_FORM_INFO.titan },
                                  { id: 'shadow',   ...SPECIAL_FORM_INFO.shadow },
                                  { id: 'purified', ...SPECIAL_FORM_INFO.purified }].map(opt => {
                                    const current = pokemon.specialForm || null;
                                    const isSelected = current === opt.id;
                                    return (
                                        <button
                                            key={String(opt.id)}
                                            onClick={() => updatePokemon({ specialForm: opt.id })}
                                            title={opt.desc}
                                            className="detail-tile"
                                            style={{
                                                cursor: 'pointer',
                                                border: isSelected ? `2px solid ${opt.color}` : undefined,
                                                borderTop: `3px solid ${opt.color}`,
                                                boxShadow: isSelected ? `0 4px 14px ${opt.color}66` : undefined,
                                                color: isSelected ? opt.color : undefined
                                            }}
                                        >
                                            <span style={{ fontSize: '20px' }}>{opt.icon}</span>
                                            <span style={{ fontSize: '12px', fontWeight: 'bold' }}>{opt.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                            {pokemon.specialForm && (
                                <>
                                    <p style={{ marginTop: '6px', fontSize: '11px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                        {SPECIAL_FORM_INFO[pokemon.specialForm]?.desc}
                                    </p>
                                    {(pokemon.specialForm === 'alpha' || pokemon.specialForm === 'totem') && (
                                        <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Raised defense stat:</span>
                                            {['def', 'sdef'].map(ds => (
                                                <button
                                                    key={ds}
                                                    onClick={() => updatePokemon({ specialFormDefStat: ds })}
                                                    style={{
                                                        padding: '3px 10px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold',
                                                        background: (pokemon.specialFormDefStat || 'def') === ds ? '#37474f' : 'var(--input-bg)',
                                                        color: (pokemon.specialFormDefStat || 'def') === ds ? 'white' : 'var(--text-muted)',
                                                        border: '1px solid var(--border-medium)'
                                                    }}
                                                >
                                                    {ds.toUpperCase()} → 15
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        {/* Species Passives — up to 3, sourced from Pokédex pool */}
                        {(() => {
                            const speciesEntry = pokedex?.find(p => p.species === pokemon.species);
                            const passivePool = speciesEntry?.passives || [];
                            const selectedPassives = pokemon.passives || [];
                            const unselectedPassives = passivePool.filter(p => !selectedPassives.includes(p));
                            if (passivePool.length === 0 && selectedPassives.length === 0) return null;
                            return (
                                <div style={{ marginBottom: '15px' }}>
                                    <label style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '8px', display: 'flex', justifyContent: 'space-between' }}>
                                        <span>Passives</span>
                                        <span className="text-muted" style={{ fontWeight: 'normal' }}>
                                            {selectedPassives.length}/3 selected
                                        </span>
                                    </label>

                                    {/* Selected Passives */}
                                    {selectedPassives.length > 0 && (
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                                            {selectedPassives.map((passive, idx) => (
                                                <div
                                                    key={idx}
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '6px',
                                                        padding: '6px 10px',
                                                        background: 'linear-gradient(135deg, #f093fb, #f5576c)',
                                                        color: 'white',
                                                        borderRadius: '16px',
                                                        fontSize: '12px'
                                                    }}
                                                >
                                                    <span
                                                        onClick={() => {
                                                            if (!showDetail) return;
                                                            const abilityData = GAME_DATA.abilities?.[passive];
                                                            showDetail(abilityData ? 'ability' : 'feature', passive, abilityData || null);
                                                        }}
                                                        style={{ cursor: 'pointer' }}
                                                    >
                                                        {passive}
                                                    </span>
                                                    <button
                                                        onClick={() => {
                                                            updatePokemon({ passives: selectedPassives.filter(p => p !== passive) });
                                                        }}
                                                        style={{
                                                            background: 'rgba(255,255,255,0.3)',
                                                            border: 'none',
                                                            borderRadius: '50%',
                                                            width: '18px',
                                                            height: '18px',
                                                            color: 'white',
                                                            cursor: 'pointer',
                                                            fontSize: '12px',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center'
                                                        }}
                                                    >
                                                        ×
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* Available Passives to Add */}
                                    {unselectedPassives.length > 0 && (
                                        <div className="abilities-available-box" style={{ padding: '10px', borderRadius: '8px' }}>
                                            <div className="text-muted" style={{ fontSize: '12px', marginBottom: '8px' }}>
                                                Tap to view details, + to add:
                                            </div>
                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                                {unselectedPassives.map((passive, idx) => {
                                                    const canAdd = selectedPassives.length < 3;
                                                    return (
                                                        <div
                                                            key={idx}
                                                            className="ability-option"
                                                            style={{
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                padding: '4px 10px',
                                                                borderRadius: '12px',
                                                                fontSize: '12px',
                                                                opacity: canAdd ? 1 : 0.5
                                                            }}
                                                        >
                                                            <span
                                                                onClick={() => {
                                                                    if (!showDetail) return;
                                                                    const abilityData = GAME_DATA.abilities?.[passive];
                                                                    showDetail(abilityData ? 'ability' : 'feature', passive, abilityData || null);
                                                                }}
                                                                style={{ cursor: 'pointer' }}
                                                            >
                                                                {passive}
                                                            </span>
                                                            {canAdd && (
                                                                <button
                                                                    onClick={() => updatePokemon({ passives: [...selectedPassives, passive] })}
                                                                    style={{
                                                                        background: '#4caf50',
                                                                        border: 'none',
                                                                        borderRadius: '50%',
                                                                        width: '16px',
                                                                        height: '16px',
                                                                        color: 'white',
                                                                        cursor: 'pointer',
                                                                        fontSize: '12px',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'center',
                                                                        marginLeft: '4px'
                                                                    }}
                                                                >
                                                                    +
                                                                </button>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })()}

                        {/* Held Item */}
                        <div style={{ marginBottom: '15px' }}>
                            <label style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '8px', display: 'block' }}>
                                Held Item
                            </label>
                            <div style={{ position: 'relative' }}>
                                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                    <input
                                        type="text"
                                        placeholder="Search or type item name..."
                                        value={heldItemSearch || pokemon.heldItem || ''}
                                        onChange={(e) => {
                                            setHeldItemSearch(e.target.value);
                                            setShowHeldItemDropdown(true);
                                        }}
                                        onFocus={() => setShowHeldItemDropdown(true)}
                                        onBlur={() => setTimeout(() => setShowHeldItemDropdown(false), 150)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && heldItemSearch.trim()) {
                                                updatePokemon({ heldItem: heldItemSearch.trim() });
                                                setHeldItemSearch('');
                                                setShowHeldItemDropdown(false);
                                            }
                                        }}
                                        style={{ flex: 1, padding: '10px', borderRadius: '6px', border: '1px solid #ddd', fontSize: '13px' }}
                                    />
                                    {pokemon.heldItem && (
                                        <button
                                            onClick={() => { updatePokemon({ heldItem: '' }); setHeldItemSearch(''); }}
                                            style={{ padding: '8px 12px', background: '#f44336', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '16px', lineHeight: 1 }}
                                            title="Clear held item"
                                        >
                                            ×
                                        </button>
                                    )}
                                </div>
                                {pokemon.heldItem && !heldItemSearch && (
                                    <div style={{ marginTop: '6px', padding: '6px 10px', borderRadius: '8px', background: 'var(--badge-bg, rgba(102,126,234,0.1))', fontSize: '12px', fontWeight: 'bold' }}>
                                        🎒 {pokemon.heldItem}
                                    </div>
                                )}
                                {showHeldItemDropdown && filteredHeldItems.length > 0 && (
                                    <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100, background: 'var(--card-bg, #fff)', border: '1px solid #ddd', borderRadius: '8px', boxShadow: '0 4px 20px rgba(0,0,0,0.15)', maxHeight: '200px', overflowY: 'auto', marginTop: '4px' }}>
                                        {filteredHeldItems.map(([name, data]) => (
                                            <div
                                                key={name}
                                                onMouseDown={() => {
                                                    updatePokemon({ heldItem: name });
                                                    setHeldItemSearch('');
                                                    setShowHeldItemDropdown(false);
                                                }}
                                                style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid var(--border-light, #eee)', fontSize: '13px' }}
                                                className="pokemon-import-option"
                                            >
                                                <div style={{ fontWeight: 'bold' }}>{name}</div>
                                                {data.effect && <div style={{ fontSize: '11px', color: 'var(--text-muted, #888)', marginTop: '2px' }}>{data.effect}</div>}
                                            </div>
                                        ))}
                                        {heldItemSearch && !filteredHeldItems.some(([n]) => n.toLowerCase() === heldItemSearch.toLowerCase()) && (
                                            <div
                                                onMouseDown={() => {
                                                    updatePokemon({ heldItem: heldItemSearch.trim() });
                                                    setHeldItemSearch('');
                                                    setShowHeldItemDropdown(false);
                                                }}
                                                style={{ padding: '10px 14px', cursor: 'pointer', fontSize: '13px', color: '#667eea', fontWeight: 'bold' }}
                                            >
                                                + Use "{heldItemSearch.trim()}" as custom item
                                            </div>
                                        )}
                                    </div>
                                )}
                                {showHeldItemDropdown && filteredHeldItems.length === 0 && heldItemSearch && (
                                    <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100, background: 'var(--card-bg, #fff)', border: '1px solid #ddd', borderRadius: '8px', boxShadow: '0 4px 20px rgba(0,0,0,0.15)', marginTop: '4px' }}>
                                        <div
                                            onMouseDown={() => {
                                                updatePokemon({ heldItem: heldItemSearch.trim() });
                                                setHeldItemSearch('');
                                                setShowHeldItemDropdown(false);
                                            }}
                                            style={{ padding: '10px 14px', cursor: 'pointer', fontSize: '13px', color: '#667eea', fontWeight: 'bold' }}
                                        >
                                            + Use "{heldItemSearch.trim()}" as custom item
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Pokemon Image */}
                        <div style={{ marginBottom: '15px' }}>
                            <label style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '8px', display: 'block' }}>
                                Pokemon Image
                            </label>
                            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                {(() => {
                                    const autoSprite = getPokemonSprite(pokemon);
                                    const avatar = displayAvatar(pokemon.avatar);
                                    const displayImg = avatar || autoSprite;
                                    if (displayImg) {
                                        return (
                                            <div style={{ position: 'relative' }}>
                                                <img
                                                    src={displayImg}
                                                    alt={pokemon.name || pokemon.species}
                                                    style={{
                                                        width: '80px',
                                                        height: '80px',
                                                        borderRadius: '8px',
                                                        objectFit: 'cover',
                                                        border: avatar ? '2px solid #ddd' : '2px solid transparent',
                                                        imageRendering: !avatar ? 'pixelated' : 'auto',
                                                    }}
                                                />
                                                {avatar && (
                                                    <button
                                                        onClick={() => updatePokemon({ avatar: '' })}
                                                        style={{
                                                            position: 'absolute',
                                                            top: '-8px',
                                                            right: '-8px',
                                                            width: '22px',
                                                            height: '22px',
                                                            borderRadius: '50%',
                                                            background: '#f44336',
                                                            color: 'white',
                                                            border: 'none',
                                                            cursor: 'pointer',
                                                            fontSize: '12px',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center'
                                                        }}
                                                    >
                                                        ×
                                                    </button>
                                                )}
                                            </div>
                                        );
                                    }
                                    return (
                                        <div style={{
                                            width: '80px',
                                            height: '80px',
                                            borderRadius: '8px',
                                            background: '#f0f0f0',
                                            border: '2px dashed #ccc',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            color: '#999'
                                        }}>
                                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                                                <circle cx="8.5" cy="8.5" r="1.5"></circle>
                                                <polyline points="21 15 16 10 5 21"></polyline>
                                            </svg>
                                        </div>
                                    );
                                })()}
                                <div style={{ flex: 1 }}>
                                    <label
                                        style={{
                                            display: 'inline-block',
                                            padding: '10px 20px',
                                            background: 'linear-gradient(135deg, #667eea, #764ba2)',
                                            color: 'white',
                                            borderRadius: '6px',
                                            cursor: 'pointer',
                                            fontSize: '13px',
                                            fontWeight: 'bold'
                                        }}
                                    >
                                        Choose Image
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={async (e) => {
                                                const file = e.target.files?.[0];
                                                e.target.value = '';
                                                if (!file) return;
                                                try {
                                                    updatePokemon({ avatar: await readAvatarFile(file, 256, 30 * 1024) });
                                                } catch {
                                                    toast.error('Could not load that image. Try a different file.');
                                                }
                                            }}
                                            style={{ display: 'none' }}
                                        />
                                    </label>
                                    <div style={{ fontSize: '12px', color: '#999', marginTop: '6px' }}>
                                        Upload an image file (PNG, JPG, etc.)
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Move Buttons */}
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                            {isInParty ? (
                                <button
                                    onClick={onMoveToReserve}
                                    style={{ padding: '8px 16px', background: '#ff9800', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
                                >
                                    Move to Reserve
                                </button>
                            ) : (
                                <button
                                    onClick={canMoveToParty ? onMoveToParty : undefined}
                                    disabled={!canMoveToParty}
                                    title={canMoveToParty ? 'Move to Party' : 'Party is full (6/6)'}
                                    style={{
                                        padding: '8px 16px',
                                        background: canMoveToParty ? '#4caf50' : '#ccc',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '6px',
                                        cursor: canMoveToParty ? 'pointer' : 'not-allowed',
                                        opacity: canMoveToParty ? 1 : 0.6
                                    }}
                                >
                                    Move to Party
                                </button>
                            )}
                            <button
                                onClick={() => exportSinglePokemon(pokemon)}
                                className="pokemon-action-btn export"
                                title="Export this Pokemon as a file for trading"
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                    <polyline points="7 10 12 15 17 10"></polyline>
                                    <line x1="12" y1="15" x2="12" y2="3"></line>
                                </svg>
                                Export
                            </button>
                            <button
                                onClick={() => copyPokemonToClipboard(pokemon)}
                                className="pokemon-action-btn export"
                                style={{ background: '#9c27b0' }}
                                title="Copy Pokemon data to clipboard for sharing"
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                                </svg>
                                Copy
                            </button>
                            <button
                                onClick={() => {
                                    showConfirm({
                                        title: 'Delete Pokémon',
                                        message: `Delete ${pokemon.name || pokemon.species || 'this Pokémon'}? This cannot be undone.`,
                                        danger: true,
                                        onConfirm: () => deletePokemon()
                                    });
                                }}
                                style={{ padding: '8px 16px', background: '#f44336', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                )}

                {editTab === 'stats' && (
                    <div>
                        <div className="text-muted" style={{ marginBottom: '10px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>Stats are fixed from species data. Nature applies ±1 to highlighted stats.</span>
                            <button
                                onClick={() => showHelp('pokemon-stats')}
                                style={HELP_BTN_STYLE}
                                aria-label="Help: Pokémon Stats"
                                title="About Pokémon stats"
                            >?</button>
                        </div>

                        {hasAnyTempBoost && (
                            <div style={{ marginBottom: '8px' }}>
                                <button
                                    onClick={() => updatePokemon({ tempStatBoosts: {} })}
                                    style={{
                                        padding: '4px 10px',
                                        background: '#ef5350',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '4px',
                                        cursor: 'pointer',
                                        fontSize: '12px',
                                        fontWeight: 'bold'
                                    }}
                                    title="Remove all temporary stat boosts"
                                >
                                    Clear all boosts
                                </button>
                            </div>
                        )}
                        <div className="detail-tile-grid">
                            {['hp', 'atk', 'def', 'satk', 'sdef', 'spd'].map(stat => {
                                const natureData = GAME_DATA?.natures?.[pokemon.nature || 'Hardy'] || {};
                                const isBuff = natureData.buff === stat;
                                const isNerf = natureData.nerf === stat;
                                const tempBoost = tempBoosts[stat] || 0;
                                const heldBonus = heldBonuses[stat] || 0;
                                const accentColor = isBuff ? '#4caf50' : isNerf ? '#f44336' : '#667eea';
                                return (
                                    <div key={stat} className="detail-tile" style={{ borderTop: `3px solid ${accentColor}` }}>
                                        <div style={{ fontSize: '12px', fontWeight: 'bold', color: accentColor }}>
                                            {stat.toUpperCase()}{isBuff ? ' ▲' : isNerf ? ' ▼' : ''}
                                        </div>
                                        <div className="text-light" style={{ fontSize: '11px' }} title="Base stat from the species Pokédex entry.">
                                            Base: {pokemon.baseStats?.[stat] ?? 0}
                                        </div>
                                        <div style={{ fontSize: '20px', fontWeight: 'bold', color: isBuff ? '#4caf50' : isNerf ? '#f44336' : 'inherit' }} title="Final stat after nature modifier (±1). Used for damage and skill checks.">
                                            {actualStats[stat]}
                                        </div>
                                        {tempBoost > 0 && (
                                            <span
                                                title="Temporary boost — click × to remove"
                                                style={{
                                                    display: 'inline-flex', alignItems: 'center', gap: '3px',
                                                    padding: '1px 5px', marginTop: '3px',
                                                    background: '#4caf5033', color: '#2e7d32',
                                                    border: '1px solid #4caf5066',
                                                    borderRadius: '10px', fontSize: '11px', fontWeight: 'bold'
                                                }}
                                            >
                                                +{tempBoost}
                                                <button
                                                    onClick={() => updatePokemon({ tempStatBoosts: { ...tempBoosts, [stat]: 0 } })}
                                                    style={{
                                                        background: 'none', border: 'none', cursor: 'pointer',
                                                        color: '#2e7d32', padding: '0 1px', fontSize: '11px', lineHeight: 1
                                                    }}
                                                    title={`Remove ${stat.toUpperCase()} temp boost`}
                                                    aria-label={`Remove ${stat.toUpperCase()} temporary boost`}
                                                >×</button>
                                            </span>
                                        )}
                                        {heldBonus > 0 && (
                                            <span
                                                title={`${pokemon.heldItem} bonus (remove held item to lose). Also locks you into your last-used move for 3 min once you attack — not enforced here.`}
                                                style={{
                                                    display: 'inline-flex', alignItems: 'center', gap: '2px',
                                                    padding: '1px 5px', marginTop: '3px',
                                                    background: '#00bcd433', color: '#006064',
                                                    border: '1px solid #00bcd466',
                                                    borderRadius: '10px', fontSize: '11px', fontWeight: 'bold'
                                                }}
                                            >
                                                +{heldBonus} 🎒
                                            </span>
                                        )}
                                        {stat !== 'hp' && (
                                            <div
                                                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', marginTop: '4px' }}
                                                title="Permanent stat bonus from a class feature or GM ruling (e.g. Breeder's Natural Edge, Evolver's Peak Form) — entered manually."
                                            >
                                                <button
                                                    onClick={() => updatePokemon({ statBonuses: { ...permBonuses, [stat]: Math.max(-6, (permBonuses[stat] || 0) - 1) } })}
                                                    disabled={(permBonuses[stat] || 0) <= -6}
                                                    style={{ padding: '0 5px', fontSize: '11px', background: 'none', color: '#8e24aa', border: '1px solid #8e24aa66', borderRadius: '4px', cursor: 'pointer', opacity: (permBonuses[stat] || 0) <= -6 ? 0.4 : 1 }}
                                                    aria-label={`Decrease ${stat.toUpperCase()} permanent bonus`}
                                                >−</button>
                                                <span style={{ fontSize: '11px', color: '#8e24aa', fontWeight: 'bold', minWidth: '30px' }}>
                                                    {(permBonuses[stat] || 0) >= 0 ? '+' : ''}{permBonuses[stat] || 0} 🔧
                                                </span>
                                                <button
                                                    onClick={() => updatePokemon({ statBonuses: { ...permBonuses, [stat]: Math.min(6, (permBonuses[stat] || 0) + 1) } })}
                                                    disabled={(permBonuses[stat] || 0) >= 6}
                                                    style={{ padding: '0 5px', fontSize: '11px', background: 'none', color: '#8e24aa', border: '1px solid #8e24aa66', borderRadius: '4px', cursor: 'pointer', opacity: (permBonuses[stat] || 0) >= 6 ? 0.4 : 1 }}
                                                    aria-label={`Increase ${stat.toUpperCase()} permanent bonus`}
                                                >+</button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <div className="detail-tile-grid" style={{ marginTop: '12px' }}>
                            <div className="detail-tile" style={{ borderTop: '3px solid #e53935' }} title="Maximum Hit Points — fixed species HP stat with nature ±1 applied.">
                                <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#e53935' }}>Max HP</div>
                                <div style={{ fontSize: '20px', fontWeight: 'bold' }}>{maxHP}</div>
                            </div>
                            <div className="detail-tile" style={{ borderTop: '3px solid #667eea' }} title="Same Type Attack Bonus: flat +4 when using moves matching your Pokémon's type.">
                                <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#667eea' }}>STAB Bonus</div>
                                <div style={{ fontSize: '20px', fontWeight: 'bold' }}>+{stabBonus}</div>
                            </div>
                            <div
                                className="detail-tile"
                                style={{ borderTop: `3px solid ${currentHP <= 0 ? '#f44336' : currentHP < maxHP * 0.25 ? '#ff9800' : '#4caf50'}` }}
                                title="Current HP after damage. When reduced to 0, the Pokémon faints."
                            >
                                <div style={{ fontSize: '12px', fontWeight: 'bold', color: currentHP <= 0 ? '#f44336' : currentHP < maxHP * 0.25 ? '#ff9800' : '#4caf50' }}>Current HP</div>
                                <div style={{ fontSize: '20px', fontWeight: 'bold' }}>{currentHP}/{maxHP}</div>
                                <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', flexWrap: 'wrap' }}>
                                    <button
                                        onClick={() => updatePokemon({ currentDamage: Math.min(maxHP, (pokemon.currentDamage || 0) + 1) })}
                                        disabled={(pokemon.currentDamage || 0) >= maxHP}
                                        style={{ padding: '1px 7px', fontSize: '11px', fontWeight: 'bold', background: '#f4433618', color: '#f44336', border: '1px solid #f4433644', borderRadius: '4px', cursor: 'pointer', opacity: (pokemon.currentDamage || 0) >= maxHP ? 0.4 : 1 }}
                                        title="Take 1 damage"
                                    >−1</button>
                                    <button
                                        onClick={() => updatePokemon({ currentDamage: Math.max(0, (pokemon.currentDamage || 0) - 1) })}
                                        disabled={!(pokemon.currentDamage || 0)}
                                        style={{ padding: '1px 7px', fontSize: '11px', fontWeight: 'bold', background: '#4caf5018', color: '#4caf50', border: '1px solid #4caf5044', borderRadius: '4px', cursor: 'pointer', opacity: !(pokemon.currentDamage || 0) ? 0.4 : 1 }}
                                        title="Heal 1 HP"
                                    >+1</button>
                                    {(pokemon.currentDamage || 0) > 0 && (
                                        <button
                                            onClick={() => updatePokemon({ currentDamage: 0 })}
                                            style={{ padding: '1px 7px', fontSize: '11px', background: 'none', color: '#666', border: '1px solid #ccc', borderRadius: '4px', cursor: 'pointer' }}
                                            title="Full heal"
                                        >Full</button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {editTab === 'moves' && (
                    <div>
                        <div className="text-muted" style={{ marginBottom: '10px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>Moves: {(pokemon.moves || []).length}/{MAX_TOTAL_MOVES} (single pool)</span>
                            <button
                                onClick={() => showHelp('move-slots')}
                                style={HELP_BTN_STYLE}
                                aria-label="Help: Move Slots"
                                title="About move slots"
                            >?</button>
                        </div>

                        <div className="detail-tile-grid" style={{ marginBottom: (pokemon.moves || []).length ? '10px' : 0 }}>
                            {(pokemon.moves || []).map((move, idx) => (
                                <div
                                    key={idx}
                                    className="detail-tile"
                                    style={{ borderTop: `3px solid ${getTypeColor(move.type)}`, cursor: showDetail ? 'pointer' : 'default' }}
                                    onClick={() => {
                                        if (showDetail) {
                                            const moveData = GAME_DATA?.moves?.[move.name] || move;
                                            showDetail('move', move.name, { ...moveData, type: move.type });
                                        }
                                    }}
                                >
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            showConfirm({
                                                title: 'Remove Move',
                                                message: `Remove ${move.name} from ${pokemon.name || pokemon.species}?`,
                                                danger: true,
                                                onConfirm: () => {
                                                    const newMoves = [...(pokemon.moves || [])];
                                                    newMoves.splice(idx, 1);
                                                    updatePokemon({ moves: newMoves });
                                                }
                                            });
                                        }}
                                        className="detail-tile-remove"
                                        title={`Remove ${move.name}`}
                                        aria-label={`Remove ${move.name}`}
                                    >✕</button>
                                    <div style={{ fontWeight: 'bold', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                        {move.name}
                                        {move.source === 'custom' && (
                                            <span style={{
                                                fontSize: '9px',
                                                color: 'white',
                                                background: '#667eea',
                                                padding: '1px 4px',
                                                borderRadius: '4px',
                                                fontWeight: 'bold'
                                            }}>
                                                Custom
                                            </span>
                                        )}
                                    </div>
                                    <span style={{
                                        padding: '1px 8px',
                                        background: getTypeColor(move.type),
                                        color: getContrastTextColor(getTypeColor(move.type)),
                                        borderRadius: '8px',
                                        fontSize: '10px',
                                        fontWeight: 'bold'
                                    }}>{move.type}</span>
                                    <div className="text-muted" style={{ fontSize: '11px' }}>
                                        {move.category} · {move.damage || 'Status'}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {(pokemon.moves || []).length < MAX_TOTAL_MOVES && (
                            <div className="add-move-panel" style={{ marginTop: '10px', padding: '12px', borderRadius: '8px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                    <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#667eea' }}>Add Move</span>
                                    <span style={{ fontSize: '11px', color: '#666' }}>
                                        <span style={{ fontWeight: 'bold' }}>{(pokemon.moves || []).length}/{MAX_TOTAL_MOVES}</span> moves
                                    </span>
                                </div>
                                <div style={{ fontSize: '11px', color: '#888', marginBottom: '10px', fontStyle: 'italic' }}>
                                    Search below, then click <span style={{ background: '#4caf50', color: 'white', padding: '1px 4px', borderRadius: '3px', fontWeight: 'bold', fontStyle: 'normal' }}>+</span> to add a move
                                </div>

                                {/* Search Input */}
                                <div style={{ position: 'relative', marginBottom: '10px' }}>
                                    <input
                                        type="text"
                                        value={moveSearch}
                                        onChange={(e) => {
                                            setMoveSearch(e.target.value);
                                            setShowMoveDropdown(true);
                                        }}
                                        onFocus={() => setShowMoveDropdown(true)}
                                        placeholder="Search moves by name or effect..."
                                        style={{
                                            width: '100%',
                                            padding: '10px',
                                            paddingRight: moveSearch ? '32px' : '10px',
                                            borderRadius: '6px',
                                            border: '1px solid #ddd',
                                            boxSizing: 'border-box'
                                        }}
                                    />
                                    {moveSearch && (
                                        <button
                                            onClick={() => setMoveSearch('')}
                                            style={{
                                                position: 'absolute',
                                                right: '8px',
                                                top: '50%',
                                                transform: 'translateY(-50%)',
                                                background: '#999',
                                                color: 'white',
                                                border: 'none',
                                                borderRadius: '50%',
                                                width: '20px',
                                                height: '20px',
                                                cursor: 'pointer',
                                                fontSize: '12px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center'
                                            }}
                                            aria-label="Clear move search"
                                        >✕</button>
                                    )}
                                </div>

                                {/* Filter Controls */}
                                <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                                    {/* Type Filter */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        <span className="text-muted" style={{ fontSize: '12px', fontWeight: 'bold' }}>Type:</span>
                                        <select
                                            value={moveTypeFilter}
                                            onChange={(e) => setMoveTypeFilter(e.target.value)}
                                            style={{
                                                padding: '4px 8px',
                                                borderRadius: '4px',
                                                border: '1px solid #ddd',
                                                fontSize: '11px',
                                                cursor: 'pointer',
                                                background: moveTypeFilter !== 'all' ? getTypeColor(moveTypeFilter) : 'white',
                                                color: moveTypeFilter !== 'all' ? getContrastTextColor(getTypeColor(moveTypeFilter)) : '#333'
                                            }}
                                        >
                                            <option value="all">All</option>
                                            {pokemonTypes.map(type => (
                                                <option key={type} value={type}>{type}</option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Category Filter */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        <span className="text-muted" style={{ fontSize: '12px', fontWeight: 'bold' }}>Cat:</span>
                                        <select
                                            value={moveCategoryFilter}
                                            onChange={(e) => setMoveCategoryFilter(e.target.value)}
                                            style={{
                                                padding: '4px 8px',
                                                borderRadius: '4px',
                                                border: '1px solid #ddd',
                                                fontSize: '11px',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            <option value="all">All</option>
                                            <option value="Physical">Physical</option>
                                            <option value="Special">Special</option>
                                            <option value="Status">Status</option>
                                        </select>
                                    </div>

                                    <span className="text-light" style={{ fontSize: '11px', marginLeft: 'auto' }}>
                                        {filteredMoves.length} moves
                                    </span>
                                </div>

                                {/* Move List */}
                                {showMoveDropdown && (
                                    <div className="move-list-container" style={{
                                        maxHeight: '200px',
                                        overflowY: 'auto',
                                        borderRadius: '6px'
                                    }}>
                                        {filteredMoves.length > 0 ? (
                                            <div className="detail-tile-grid" style={{ padding: '8px' }}>
                                            {filteredMoves.map(([name, data]) => (
                                                <div
                                                    key={name}
                                                    className="detail-tile"
                                                    style={{ borderTop: `3px solid ${getTypeColor(data.type)}` }}
                                                >
                                                    <div style={{ fontWeight: 'bold', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                                        {name}
                                                        {data.isCustom && (
                                                            <span style={{
                                                                fontSize: '9px',
                                                                color: 'white',
                                                                background: '#667eea',
                                                                padding: '1px 4px',
                                                                borderRadius: '4px',
                                                                fontWeight: 'bold'
                                                            }}>
                                                                Custom
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                                                        <span style={{
                                                            padding: '1px 6px',
                                                            background: getTypeColor(data.type),
                                                            color: getContrastTextColor(getTypeColor(data.type)),
                                                            borderRadius: '8px',
                                                            fontSize: '9px',
                                                            fontWeight: 'bold'
                                                        }}>{data.type}</span>
                                                        <span style={{
                                                            padding: '1px 6px',
                                                            background: data.category === 'Physical' ? '#e65100' : data.category === 'Special' ? '#1565c0' : '#616161',
                                                            color: 'white',
                                                            borderRadius: '8px',
                                                            fontSize: '9px',
                                                            fontWeight: 'bold'
                                                        }}>{data.category?.charAt(0) || '?'}</span>
                                                    </div>
                                                    <div className="text-muted" style={{ fontSize: '11px' }}>
                                                        {data.damage || 'Status'} · {data.frequency || 'At-Will'}
                                                    </div>
                                                    <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', marginTop: '2px' }}>
                                                        <button
                                                            onClick={() => addMoveWithSource(name, data, data.isCustom ? 'custom' : 'species')}
                                                            style={{
                                                                padding: '2px 8px',
                                                                background: (pokemon.moves?.length || 0) >= MAX_TOTAL_MOVES ? '#ff9800' : '#4caf50',
                                                                color: 'white',
                                                                border: 'none',
                                                                borderRadius: '4px',
                                                                fontSize: '10px',
                                                                fontWeight: 'bold',
                                                                cursor: 'pointer'
                                                            }}
                                                            title={(pokemon.moves?.length || 0) >= MAX_TOTAL_MOVES ? "Replace a move (at limit)" : "Add move"}
                                                            aria-label={`Add ${name} to moves`}
                                                        >
                                                            +
                                                        </button>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                if (showDetail) {
                                                                    showDetail('move', name, { ...data, type: data.type });
                                                                }
                                                            }}
                                                            style={{
                                                                padding: '2px 8px',
                                                                background: getTypeColor(data.type),
                                                                color: getContrastTextColor(getTypeColor(data.type)),
                                                                border: 'none',
                                                                borderRadius: '8px',
                                                                fontSize: '11px',
                                                                cursor: 'pointer'
                                                            }}
                                                            title="View move details"
                                                            aria-label={`View details for ${name}`}
                                                        >
                                                            ℹ
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                            </div>
                                        ) : (
                                            <div className="text-light" style={{ padding: '20px', textAlign: 'center' }}>
                                                {moveSearch || moveTypeFilter !== 'all' || moveCategoryFilter !== 'all'
                                                    ? 'No moves match your filters'
                                                    : 'Search or filter to find moves'}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Custom Move — only shown while browsing, prefills the name from the search box */}
                                {showMoveDropdown && (
                                    <button
                                        onClick={() => {
                                            openCustomMoveModal(pokemon.id, moveSearch);
                                            setMoveSearch('');
                                        }}
                                        style={{
                                            width: '100%',
                                            marginTop: '6px',
                                            padding: '6px',
                                            background: 'none',
                                            border: '1px dashed #667eea',
                                            borderRadius: '4px',
                                            color: '#667eea',
                                            fontSize: '11px',
                                            fontWeight: 'bold',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        + Create Custom Move{moveSearch ? `: "${moveSearch}"` : ''}
                                    </button>
                                )}

                                {/* Toggle Button */}
                                <button
                                    onClick={() => setShowMoveDropdown(!showMoveDropdown)}
                                    style={{
                                        width: '100%',
                                        marginTop: '8px',
                                        padding: '6px',
                                        background: showMoveDropdown ? '#f44336' : '#667eea',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '4px',
                                        fontSize: '12px',
                                        fontWeight: 'bold',
                                        cursor: 'pointer'
                                    }}
                                >
                                    {showMoveDropdown ? '▲ Hide Moves' : '▼ Browse Moves'}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {editTab === 'skills' && (
                    <div>
                        <div style={{ marginBottom: '10px', fontSize: '12px', color: '#666', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>Pokemon Skills (from species data)</span>
                            <button
                                onClick={() => showHelp('pokemon-skills')}
                                style={HELP_BTN_STYLE}
                                aria-label="Help: Pokémon Skills"
                                title="About Pokémon skills"
                            >?</button>
                        </div>

                        {(pokemon.pokemonSkills || []).filter(s => s.name && (s.value === undefined || s.value > 0)).length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '20px', color: '#999' }}>
                                No skills data for this species
                            </div>
                        ) : (
                            <div className="detail-tile-grid">
                                {(pokemon.pokemonSkills || []).filter(s => s.name && (s.value === undefined || s.value > 0)).map((skill, idx) => (
                                    <div
                                        key={idx}
                                        onClick={() => {
                                            if (showDetail) {
                                                // Try exact match first, then case-insensitive search
                                                let skillData = GAME_DATA?.pokemonSkills?.[skill.name];
                                                if (!skillData && GAME_DATA?.pokemonSkills) {
                                                    // Try to find a matching skill name (handles "Mindlock" vs "Mind Lock", etc.)
                                                    const normalizedName = skill.name.toLowerCase().replace(/\s+/g, '');
                                                    const matchingKey = Object.keys(GAME_DATA.pokemonSkills).find(key =>
                                                        key.toLowerCase().replace(/\s+/g, '') === normalizedName
                                                    );
                                                    if (matchingKey) skillData = GAME_DATA.pokemonSkills[matchingKey];
                                                }
                                                showDetail('pokemonSkill', skill.name, { ...skillData, value: skill.value });
                                            }
                                        }}
                                        className="detail-tile"
                                        style={{
                                            borderTop: `3px solid ${skill.value !== undefined ? 'var(--skill-value-color, #9c27b0)' : 'var(--skill-no-value-color, #4caf50)'}`,
                                            cursor: showDetail ? 'pointer' : 'default'
                                        }}
                                    >
                                        <div style={{ fontWeight: 'bold', fontSize: '13px' }}>
                                            {skill.name}
                                        </div>
                                        {skill.value !== undefined && (
                                            <div style={{
                                                padding: '2px 10px',
                                                background: 'var(--skill-value-color, #9c27b0)',
                                                color: 'white',
                                                borderRadius: '12px',
                                                fontSize: '12px',
                                                fontWeight: 'bold'
                                            }}>
                                                {skill.value}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {editTab === 'evolution' && (
                    <div>
                        {getEvolutionOptions && (() => {
                            const { canEvolve, canDevolve } = getEvolutionOptions(pokemon);
                            return (
                                <>
                                    {canEvolve && canEvolve.length > 0 && (
                                        <div style={{ marginBottom: '15px' }}>
                                            <h4 style={{ marginBottom: '10px' }}>Evolution Options</h4>
                                            <div className="detail-tile-grid">
                                            {canEvolve.map((evo, idx) => (
                                                <div
                                                    key={idx}
                                                    className={`detail-tile evolution-option-card ${evo.canEvolveNow ? 'can-evolve' : 'cannot-evolve'}`}
                                                >
                                                    <div style={{
                                                        width: '44px', height: '44px', borderRadius: '50%', overflow: 'hidden',
                                                        background: 'linear-gradient(135deg, #667eea, #764ba2)',
                                                        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px'
                                                    }}>
                                                        {getPokemonDisplayImage({ species: evo.species, regionalForm: evo.regionalForm }) ? (
                                                            <img
                                                                src={getPokemonDisplayImage({ species: evo.species, regionalForm: evo.regionalForm })}
                                                                alt=""
                                                                onError={(e) => { e.target.style.display = 'none'; }}
                                                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                            />
                                                        ) : '🔴'}
                                                    </div>
                                                    <div style={{ fontWeight: 'bold', fontSize: '13px' }}>
                                                        {evo.regionalForm ? `${evo.regionalForm} ${evo.species}` : evo.species}
                                                    </div>
                                                    <div className="text-muted" style={{ fontSize: '11px' }}>
                                                        {evo.reason || evo.requirement}
                                                        {evo.note && ` (${evo.note})`}
                                                    </div>
                                                    {evo.canEvolveNow && evolvePokemon && (
                                                        <button
                                                            onClick={() => {
                                                                showConfirm({
                                                                    title: 'Evolve Pokémon',
                                                                    message: `Evolve ${pokemon.name || pokemon.species} into ${evo.regionalForm ? `${evo.regionalForm} ${evo.species}` : evo.species}? This changes its stats, sprite, and available moves/abilities.`,
                                                                    danger: true,
                                                                    onConfirm: () => evolvePokemon(pokemon.id, evo.species, evo.regionalForm, evo.needsItem)
                                                                });
                                                            }}
                                                            style={{
                                                                marginTop: '2px',
                                                                padding: '6px 12px',
                                                                background: 'linear-gradient(135deg, #667eea, #764ba2)',
                                                                color: 'white',
                                                                border: 'none',
                                                                borderRadius: '6px',
                                                                cursor: 'pointer',
                                                                fontSize: '12px'
                                                            }}
                                                        >
                                                            Evolve{evo.needsItem ? ` (uses ${evo.needsItem})` : ''}
                                                        </button>
                                                    )}
                                                </div>
                                            ))}
                                            </div>
                                        </div>
                                    )}

                                    {canDevolve && devolvePokemon && (
                                        <div>
                                            <h4 style={{ marginBottom: '10px' }}>Devolution</h4>
                                            <div className="detail-tile-grid">
                                            <div className="detail-tile evolution-option-card devolve">
                                                <div style={{
                                                    width: '44px', height: '44px', borderRadius: '50%', overflow: 'hidden',
                                                    background: 'linear-gradient(135deg, #667eea, #764ba2)',
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px'
                                                }}>
                                                    {getPokemonDisplayImage({ species: canDevolve.species }) ? (
                                                        <img
                                                            src={getPokemonDisplayImage({ species: canDevolve.species })}
                                                            alt=""
                                                            onError={(e) => { e.target.style.display = 'none'; }}
                                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                        />
                                                    ) : '🔴'}
                                                </div>
                                                <div style={{ fontWeight: 'bold', fontSize: '13px' }}>{canDevolve.species}</div>
                                                <div className="text-muted" style={{ fontSize: '11px' }}>
                                                    Revert to previous form
                                                </div>
                                                <button
                                                    onClick={() => {
                                                        showConfirm({
                                                            title: 'Devolve Pokémon',
                                                            message: `Revert ${pokemon.name || pokemon.species} to ${canDevolve.species}? This changes its stats, sprite, and available moves/abilities.`,
                                                            danger: true,
                                                            onConfirm: () => devolvePokemon(pokemon.id, canDevolve.species)
                                                        });
                                                    }}
                                                    style={{
                                                        marginTop: '2px',
                                                        padding: '6px 12px',
                                                        background: '#f44336',
                                                        color: 'white',
                                                        border: 'none',
                                                        borderRadius: '6px',
                                                        cursor: 'pointer',
                                                        fontSize: '12px'
                                                    }}
                                                >
                                                    Devolve
                                                </button>
                                            </div>
                                            </div>
                                        </div>
                                    )}

                                    {(!canEvolve || canEvolve.length === 0) && !canDevolve && (
                                        <div className="text-light" style={{ textAlign: 'center', padding: '20px' }}>
                                            No evolution options available for {pokemon.species || 'this Pokemon'}
                                        </div>
                                    )}
                                </>
                            );
                        })()}
                    </div>
                )}
            </div>

        </div>
    );
};

const quickBtnStyle = {
    width: '28px',
    height: '28px',
    border: '1px solid #ddd',
    borderRadius: '4px',
    background: 'white',
    cursor: 'pointer',
    fontSize: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#666'
};

const tileMenuStyle = {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: '4px',
    zIndex: 20,
    background: 'var(--species-dropdown-bg)',
    border: '1px solid var(--border-medium)',
    borderRadius: '8px',
    boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
    padding: '4px',
    minWidth: '160px',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
};

const tileMenuItemStyle = {
    padding: '7px 10px',
    border: 'none',
    borderRadius: '5px',
    background: 'transparent',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: 'bold',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    color: 'var(--collapsed-btn-text)',
    whiteSpace: 'nowrap',
    textAlign: 'left',
    width: '100%'
};

const statBtnStyle = {
    width: '30px',
    height: '30px',
    border: '1px solid #ddd',
    borderRadius: '4px',
    background: 'white',
    cursor: 'pointer',
    fontSize: '16px'
};

export default PokemonCard;
