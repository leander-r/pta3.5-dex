// ============================================================
// Pokemon Card Component
// ============================================================
// Picks between the collapsed tile and the expanded editor. Wrapped in memo so editing
// one Pokemon doesn't re-render the others: pass it stable callbacks (see PokemonTab).

import React, { memo, useState } from 'react';
import { getTypeColor } from '../../utils/typeUtils.js';
import PokemonCardCollapsed from './PokemonCardCollapsed.jsx';
import PokemonCardHeader from './PokemonCardHeader.jsx';
import PokemonCardInfoTab from './PokemonCardInfoTab.jsx';
import PokemonCardStatsTab from './PokemonCardStatsTab.jsx';
import PokemonCardMovesTab from './PokemonCardMovesTab.jsx';
import PokemonCardSkillsTab from './PokemonCardSkillsTab.jsx';
import PokemonCardEvolutionTab from './PokemonCardEvolutionTab.jsx';
import useTabListKeyboard from '../../hooks/useTabListKeyboard.js';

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
    const onTabKeyDown = useTabListKeyboard();
    const [editTab, setEditTab] = useState('info');

    const primaryType = pokemon.types?.[0] || 'Normal';
    const secondaryType = pokemon.types?.[1] || null;
    const primaryColor = getTypeColor(primaryType);
    const secondaryColor = secondaryType ? getTypeColor(secondaryType) : primaryColor;

    // Collapsed view
    if (!isEditing) {
        return (
            <PokemonCardCollapsed
                pokemon={pokemon}
                setEditing={setEditing}
                isInParty={isInParty}
                canMoveToParty={canMoveToParty}
                onMoveToParty={onMoveToParty}
                onMoveToReserve={onMoveToReserve}
                onMoveUp={onMoveUp}
                onMoveDown={onMoveDown}
                canMoveUp={canMoveUp}
                canMoveDown={canMoveDown}
                primaryType={primaryType}
                secondaryType={secondaryType}
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
                isDragging={isDragging}
                isDragOver={isDragOver}
                onDragStart={onDragStart}
                onDragOver={onDragOver}
                onDrop={onDrop}
                onDragEnd={onDragEnd}
                compareMode={compareMode}
                isCompareSelected={isCompareSelected}
                onToggleCompare={onToggleCompare}
            />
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
            <PokemonCardHeader
                pokemon={pokemon}
                updatePokemon={updatePokemon}
                setEditing={setEditing}
                restorePokemon={restorePokemon}
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
            />

            {/* Edit Tabs */}
            <div className="tabs pokemon-card-tabs" role="tablist" aria-label="Pokémon details" onKeyDown={onTabKeyDown} style={{ padding: '0 15px' }}>
                {['info', 'stats', 'moves', 'skills', 'evolution'].map(tab => (
                    <button
                        key={tab}
                        className={`tab ${editTab === tab ? 'active' : ''}`} role="tab" aria-selected={editTab === tab} tabIndex={editTab === tab ? 0 : -1}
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
                    <PokemonCardInfoTab
                        pokemon={pokemon}
                        updatePokemon={updatePokemon}
                        deletePokemon={deletePokemon}
                        isInParty={isInParty}
                        canMoveToParty={canMoveToParty}
                        onMoveToParty={onMoveToParty}
                        onMoveToReserve={onMoveToReserve}
                    />
                )}
                {editTab === 'stats' && (
                    <PokemonCardStatsTab
                        pokemon={pokemon}
                        updatePokemon={updatePokemon}
                    />
                )}
                {editTab === 'moves' && (
                    <PokemonCardMovesTab
                        pokemon={pokemon}
                        updatePokemon={updatePokemon}
                        isInParty={isInParty}
                    />
                )}
                {editTab === 'skills' && (
                    <PokemonCardSkillsTab
                        pokemon={pokemon}
                    />
                )}
                {editTab === 'evolution' && (
                    <PokemonCardEvolutionTab
                        pokemon={pokemon}
                        evolvePokemon={evolvePokemon}
                        devolvePokemon={devolvePokemon}
                    />
                )}
            </div>

        </div>
    );
};

export default memo(PokemonCard);
