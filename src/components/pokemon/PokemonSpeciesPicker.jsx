// ============================================================
// Species search, filters, custom species and regional form choice
// ============================================================

import React, { useState, useMemo } from 'react';
import { getTypeColor } from '../../utils/typeUtils.js';
import { getPokemonDisplayImage, getPokemonSprite } from '../../utils/pokemonSprite.js';
import { usePokedex, useModal, useConfirmModal, usePokemonContext } from '../../contexts/index.js';
import { POKEMON_TYPES } from './pokemonTypes.js';

const PokemonSpeciesPicker = ({ pokemon, updatePokemon }) => {
    const { pokedex, pokedexLoading, customSpecies, setCustomSpecies } = usePokedex();
    const { setShowCustomSpeciesModal, setEditingCustomSpeciesId } = useModal();
    const { showConfirm } = useConfirmModal();
    const { applySpeciesToPokemon } = usePokemonContext();
    const [speciesSearch, setSpeciesSearch] = useState('');
    const [speciesTypeFilter, setSpeciesTypeFilter] = useState('all');
    const [speciesSort, setSpeciesSort] = useState('name'); // 'name', 'bst-high', 'bst-low', 'id'
    const [showSpeciesDropdown, setShowSpeciesDropdown] = useState(false);
    // Regional form selection state
    const [showRegionalFormSelect, setShowRegionalFormSelect] = useState(false);
    const [pendingSpeciesData, setPendingSpeciesData] = useState(null);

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

    // PokemonContext.applySpeciesToPokemon owns the species/ability/move rules; don't
    // reimplement them here (an earlier copy drifted and never set pokemon.ability).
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

    return (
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
                                            background: speciesTypeFilter === 'all' ? '#5a67d8' : 'var(--species-filter-inactive)',
                                            color: speciesTypeFilter === 'all' ? 'white' : 'var(--species-label-text)',
                                            fontSize: '10px',
                                            fontWeight: 'bold',
                                            cursor: 'pointer'
                                        }}
                                    >All</button>
                                    {POKEMON_TYPES.map(type => (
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
                                    <select aria-label="Sort species"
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
                                                        background: '#5a67d8',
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
                                                                background: '#5a67d8',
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
                                        background: '#5a67d8',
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
    );
};

export default PokemonSpeciesPicker;
