// ============================================================
// Pokemon Card — Collapsed Tile
// ============================================================

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { getContrastTextColor } from '../../utils/typeUtils.js';
import { calculatePokemonHP } from '../../utils/dataUtils.js';
import { getPokemonDisplayImage } from '../../utils/pokemonSprite.js';
import { useGameData, useDetailModal } from '../../contexts/index.js';
import { STATUS_CONDITIONS } from '../../data/statusConditions.js';
import { SPECIAL_FORM_INFO } from '../../data/specialForms.js';
import { LOYALTY_INFO } from './loyaltyInfo.js';

const PokemonCardCollapsed = ({
    pokemon, setEditing,
    isInParty, canMoveToParty, onMoveToParty, onMoveToReserve, onMoveUp, onMoveDown, canMoveUp, canMoveDown,
    primaryType, secondaryType, primaryColor, secondaryColor,
    isDragging, isDragOver, onDragStart, onDragOver, onDrop, onDragEnd,
    compareMode, isCompareSelected, onToggleCompare
}) => {
    const { GAME_DATA } = useGameData();
    const { showDetail } = useDetailModal();
    // Collapsed tile overflow menu (Move Up/Down/Party/Reserve)
    const [showTileMenu, setShowTileMenu] = useState(false);
    const tileMenuRef = useRef(null);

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

    const maxHP = useMemo(() => calculatePokemonHP(pokemon), [pokemon]);
    const currentHP = maxHP - (pokemon.currentDamage || 0);
    const activeStatusConditions = STATUS_CONDITIONS.filter(c => pokemon.statusConditions?.[c.key]);
    const loyaltyLevel = pokemon.loyalty ?? 2;
    const loyaltyInfo = LOYALTY_INFO[loyaltyLevel] || LOYALTY_INFO[2];
    const hpRatio = currentHP / maxHP;
    const hpColor = hpRatio > 0.5 ? '#4caf50' : hpRatio > 0.25 ? '#ff9800' : '#f44336';
    const hpTextColor = `var(--hp-${hpRatio > 0.5 ? 'high' : hpRatio > 0.25 ? 'mid' : 'low'}-text)`;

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
                        aria-label={`Compare ${pokemon.name || pokemon.species || 'Pokémon'}`}
                        style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                    />
                ) : (
                    // Mouse only; keyboard users have Move Up/Down in the menu
                    <span
                        aria-hidden="true"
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
                        aria-label={`More actions for ${pokemon.name || pokemon.species || 'Pokémon'}`}
                        aria-expanded={showTileMenu}
                        className="tile-menu-btn"
                        style={{
                            position: 'relative',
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
            {/* A button so the keyboard can open the card; its click bubbles to the tile's own handler */}
            <button type="button" style={{
                fontWeight: 'bold', fontSize: '14px', marginTop: '4px', maxWidth: '100%',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                background: 'none', border: 'none', padding: 0, color: 'inherit', fontFamily: 'inherit', cursor: 'pointer'
            }}>
                {pokemon.name || pokemon.species || 'Unknown'}
            </button>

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
                <div style={{ fontSize: '10px', fontWeight: 'bold', textAlign: 'center', marginTop: '2px', color: hpTextColor }}>
                    {currentHP}/{maxHP}
                </div>
            </div>
        </div>
    );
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

export default PokemonCardCollapsed;
