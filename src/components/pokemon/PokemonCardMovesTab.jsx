// ============================================================
// Pokemon Card — Moves Tab
// ============================================================

import React, { useState, useMemo } from 'react';
import toast from '../../utils/toast.js';
import { getTypeColor, getContrastTextColor } from '../../utils/typeUtils.js';
import { useGameData, usePokedex, useModal, useConfirmModal, useDetailModal, useHelp } from '../../contexts/index.js';
import { MAX_TOTAL_MOVES } from '../../data/constants.js';
import { getMonsterDie, hasStyleConflict, resolveMonsterDie } from '../../utils/dataUtils.js';
import { POKEMON_TYPES } from './pokemonTypes.js';
import { HELP_BTN_STYLE } from '../common/helpBtnStyle.js';
import MoveCategoryIcon from '../common/MoveCategoryIcon.jsx';
import EmptyState from '../common/EmptyState.jsx';

const PokemonCardMovesTab = ({ pokemon, updatePokemon, isInParty }) => {
    const { GAME_DATA, customMoves } = useGameData();
    const { pokedex } = usePokedex();
    const monsterDie = getMonsterDie(pokemon, pokedex);
    const { showDetail } = useDetailModal();
    const { showConfirm } = useConfirmModal();
    const { setShowMoveLearnModal, setMoveLearnData, openCustomMoveModal } = useModal();
    const { showHelp } = useHelp();
    // Move selection state
    const [moveSearch, setMoveSearch] = useState('');
    const [moveTypeFilter, setMoveTypeFilter] = useState('all');
    const [moveCategoryFilter, setMoveCategoryFilter] = useState('all');
    const [showMoveDropdown, setShowMoveDropdown] = useState(false);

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
        // PTA3.5: only one Style per Pokémon — the modal then offers to swap the current one
        const styleConflict = hasStyleConflict(pokemon, { ...moveData, name: moveName });
        if (styleConflict || (pokemon.moves?.length || 0) >= MAX_TOTAL_MOVES) {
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
                styleConflict,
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

    return (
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
                                    background: '#5a67d8',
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
                            <MoveCategoryIcon category={move.category} size={10} /> {move.category}{(move.damage || move.category !== 'Style') && ` · ${resolveMonsterDie(move.damage, monsterDie) || 'Status'}`}
                        </div>
                    </div>
                ))}
            </div>

            {(pokemon.moves || []).length < MAX_TOTAL_MOVES && (
                <div className="add-move-panel" style={{ marginTop: '10px', padding: '12px', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--purple-text)' }}>Add Move</span>
                        <span style={{ fontSize: '11px', color: '#666' }}>
                            <span style={{ fontWeight: 'bold' }}>{(pokemon.moves || []).length}/{MAX_TOTAL_MOVES}</span> moves
                        </span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '10px', fontStyle: 'italic' }}>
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
                            <select aria-label="Filter moves by type"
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
                                {POKEMON_TYPES.map(type => (
                                    <option key={type} value={type}>{type}</option>
                                ))}
                            </select>
                        </div>

                        {/* Category Filter */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span className="text-muted" style={{ fontSize: '12px', fontWeight: 'bold' }}>Cat:</span>
                            <select aria-label="Filter moves by category"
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
                                <option value="Style">Style</option>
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
                                                    background: '#5a67d8',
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
                                            <MoveCategoryIcon category={data.category} label />
                                        </div>
                                        <div className="text-muted" style={{ fontSize: '11px' }}>
                                            {resolveMonsterDie(data.damage, monsterDie) || (data.category === 'Style' ? 'Style' : 'Status')} · {data.frequency || 'At-Will'}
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
                                <EmptyState
                                    compact icon="🔍"
                                    title={moveSearch || moveTypeFilter !== 'all' || moveCategoryFilter !== 'all'
                                        ? 'No moves match your filters'
                                        : 'Search or filter to find moves'}
                                />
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
                                color: 'var(--purple-text)',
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
                            background: showMoveDropdown ? '#f44336' : '#5a67d8',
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
    );
};

export default PokemonCardMovesTab;
