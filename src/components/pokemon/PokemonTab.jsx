// ============================================================
// Pokemon Tab Component
// ============================================================
// Main Pokemon management tab

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import PokemonCard from './PokemonCard.jsx';
import { MAX_PARTY_SIZE, CUSTOM_SPECIES_FILE_TYPE } from '../../data/constants.js';
import { importSinglePokemon, isOwnPokemonExport } from '../../utils/exportUtils.js';
import { sanitizeImportedCustomSpecies } from '../../utils/importSanitizers.js';
import { POKEMON_TYPES, getCombinedTypeEffectiveness } from '../../data/typeChart.js';
import { calculatePokemonHP, needsRules35Update } from '../../utils/dataUtils.js';
import { getTypeColor } from '../../utils/typeUtils.js';
import toast from '../../utils/toast.js';
import { useUI, useModal, useConfirmModal, usePokedex, useTrainerContext, usePokemonContext } from '../../contexts/index.js';
import { MAX_POKEMON_IMPORT_BYTES } from '../../data/constants.js';
import { safeLocalStorageGet, safeLocalStorageSet } from '../../utils/storageUtils.js';
import useTabListKeyboard from '../../hooks/useTabListKeyboard.js';

/**
 * PokemonTab - Main Pokemon management container
 * Uses contexts directly for all state
 */
const PokemonTab = () => {
    const onTabKeyDown = useTabListKeyboard();
    // Get state from contexts
    const { pokedex, customSpecies, setCustomSpecies } = usePokedex();
    const { pokemonView, setPokemonView, editingPokemon: editingPokemonId, setEditingPokemon: setEditingPokemonId } = useUI();
    const { openComparison } = useModal();
    const { showConfirm } = useConfirmModal();
    const { trainer, setTrainer, party, reserve, setParty, setReserve, moveToParty, moveToReserve, movePokemonUp, movePokemonDown, sortPokemonList, reorderPokemon } = useTrainerContext();
    const { addPokemon, updateToRules, updatePokemon, restorePokemon, deletePokemon, importPokemon, evolvePokemon, devolvePokemon } = usePokemonContext();
    const [filter, setFilter] = useState(() => ({
        search: '',
        type: safeLocalStorageGet('pta35-pokemon-filter-type', '')
    }));
    const [sortDir, setSortDir] = useState(() => safeLocalStorageGet('pta35-pokemon-sort-dir', 'asc'));
    const [lastSortBy, setLastSortBy] = useState(() => safeLocalStorageGet('pta35-pokemon-sort-by', ''));
    const [showMoreMenu, setShowMoreMenu] = useState(false);
    const fileInputRef = useRef(null);
    const moreMenuRef = useRef(null);

    // Drag-and-drop state
    const [dragId, setDragId] = useState(null);
    const [dragOverId, setDragOverId] = useState(null);

    // Compare mode state
    const [compareMode, setCompareMode] = useState(false);
    const [compareSelected, setCompareSelected] = useState([]);

    // Active tool panel: 'search' | 'coverage' | 'presets' | null
    const [activePanel, setActivePanel] = useState(null);

    // Party presets
    const [presetName, setPresetName] = useState('');
    const partyPresets = trainer.partyPresets || [];

    const handleSavePreset = () => {
        const name = presetName.trim();
        if (!name) { toast.warning('Enter a preset name.'); return; }
        if (!party.length) { toast.warning('Party is empty.'); return; }
        const preset = { id: Date.now(), name, pokemonIds: party.map(p => p.id) };
        setTrainer(prev => ({ ...prev, partyPresets: [...(prev.partyPresets || []), preset] }));
        setPresetName('');
        toast.success(`Saved preset "${name}"`);
    };

    const handleLoadPreset = (preset) => {
        const all = [...party, ...reserve];
        const newParty = preset.pokemonIds.map(id => all.find(p => p.id === id)).filter(Boolean).slice(0, MAX_PARTY_SIZE);
        const newReserve = all.filter(p => !newParty.find(np => np.id === p.id));
        setParty(newParty);
        setReserve(newReserve);
        toast.success(`Loaded preset "${preset.name}"`);
    };

    const handleDeletePreset = (presetId) => {
        setTrainer(prev => ({ ...prev, partyPresets: (prev.partyPresets || []).filter(p => p.id !== presetId) }));
    };

    // Team type coverage — computed from party types + move types
    const teamCoverage = useMemo(() => {
        if (!party.length) return null;
        const weakCount = {};
        const resistCount = {};
        const immuneCount = {};
        party.forEach(p => {
            const eff = getCombinedTypeEffectiveness(p.types || []);
            [...eff.weak, ...eff.superWeak].forEach(t => { weakCount[t] = (weakCount[t] || 0) + 1; });
            [...eff.resist, ...eff.superResist].forEach(t => { resistCount[t] = (resistCount[t] || 0) + 1; });
            eff.immune.forEach(t => { immuneCount[t] = (immuneCount[t] || 0) + 1; });
        });
        const offenseTypes = new Set();
        party.forEach(p => {
            (p.types || []).forEach(t => offenseTypes.add(t));
            (p.moves || []).forEach(m => { if (m.type) offenseTypes.add(m.type); });
        });
        return { weakCount, resistCount, immuneCount, offenseTypes };
    }, [party]);

    const outdatedCount = useMemo(() => [...party, ...reserve].filter(p => needsRules35Update(p, pokedex)).length, [party, reserve, pokedex]);

    // Custom species export/import handlers
    const customSpeciesFileRef = useRef(null);

    const handleExportCustomSpecies = () => {
        if (!customSpecies.length) { toast.warning('No custom species to export.'); return; }
        const data = JSON.stringify({ type: CUSTOM_SPECIES_FILE_TYPE, version: '1.0', customSpecies }, null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pta35-custom-species-${new Date().toISOString().slice(0,10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success(`Exported ${customSpecies.length} custom species.`);
    };

    const handleImportCustomSpecies = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        if (file.size > 500_000) { toast.error('File too large (max 500 KB).'); return; }
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const parsed = JSON.parse(ev.target.result);
                if (![CUSTOM_SPECIES_FILE_TYPE, 'pta-custom-species'].includes(parsed.type) || !Array.isArray(parsed.customSpecies)) {
                    toast.error('Invalid custom species file.'); return;
                }
                const incoming = sanitizeImportedCustomSpecies(parsed.customSpecies);
                const add = () => setCustomSpecies(prev => {
                    const existing = new Set(prev.map(s => s.species?.toLowerCase()));
                    const fresh = incoming.filter(s => !existing.has(s.species?.toLowerCase()));
                    toast.success(`Imported ${fresh.length} new species (${incoming.length - fresh.length} duplicates skipped).`);
                    return [...prev, ...fresh];
                });
                if (parsed.type === CUSTOM_SPECIES_FILE_TYPE) { add(); return; }
                showConfirm({
                    title: 'Is This File From This App?',
                    message: 'It may be an old export of yours, or it may come from PTA Dex or PTA3 Dex, whose species use different rules. Import it anyway?',
                    confirmLabel: 'Import',
                    onConfirm: add
                });
            } catch { toast.error('Could not parse file — is it valid JSON?'); }
        };
        reader.readAsText(file);
    };

    const handleDragStart = useCallback((id) => setDragId(id), []);
    const handleDragOver = useCallback((id) => { if (id !== dragId) setDragOverId(id); }, [dragId]);
    const handleDrop = useCallback((id) => {
        if (dragId && id !== dragId) reorderPokemon(dragId, id, pokemonView === 'party');
        setDragId(null);
        setDragOverId(null);
    }, [dragId, reorderPokemon, pokemonView]);
    const handleDragEnd = useCallback(() => { setDragId(null); setDragOverId(null); }, []);

    // Each card gets its own callbacks that never change, so memo(PokemonCard) can skip
    // cards whose Pokémon didn't change. They read the current actions through a ref,
    // because the actions themselves are recreated whenever any Pokémon is edited.
    const latestRef = useRef(null);
    latestRef.current = { updatePokemon, restorePokemon, deletePokemon, moveToParty, moveToReserve, movePokemonUp, movePokemonDown, evolvePokemon, devolvePokemon, inParty: pokemonView === 'party' };
    const cardCallbacksRef = useRef(new Map());
    const getCardCallbacks = (id) => {
        let callbacks = cardCallbacksRef.current.get(id);
        if (!callbacks) {
            const call = (action, ...args) => latestRef.current[action](id, ...args);
            callbacks = {
                setEditing: (editing) => setEditingPokemonId(editing ? id : null),
                updatePokemon: (updates) => call('updatePokemon', updates),
                restorePokemon: (snapshot) => call('restorePokemon', snapshot),
                deletePokemon: () => call('deletePokemon'),
                onMoveToParty: () => call('moveToParty'),
                onMoveToReserve: () => call('moveToReserve'),
                onMoveUp: () => call('movePokemonUp', latestRef.current.inParty),
                onMoveDown: () => call('movePokemonDown', latestRef.current.inParty)
            };
            cardCallbacksRef.current.set(id, callbacks);
        }
        return callbacks;
    };
    // evolve/devolve already take the id from the card, so one pair serves every card
    const evolveCard = useCallback((...args) => latestRef.current.evolvePokemon(...args), []);
    const devolveCard = useCallback((...args) => latestRef.current.devolvePokemon(...args), []);

    // Forget callbacks of Pokémon that are gone
    useEffect(() => {
        const ids = new Set([...party, ...reserve].map(p => p.id));
        for (const id of cardCallbacksRef.current.keys()) {
            if (!ids.has(id)) cardCallbacksRef.current.delete(id);
        }
    }, [party, reserve]);

    const toggleCompareSelect = useCallback((id) => {
        setCompareSelected(prev => {
            if (prev.includes(id)) return prev.filter(x => x !== id);
            if (prev.length >= 2) return prev;
            return [...prev, id];
        });
    }, []);

    const exitCompareMode = useCallback(() => {
        setCompareMode(false);
        setCompareSelected([]);
    }, []);

    // Close coverage/presets panel when switching to reserve view
    useEffect(() => {
        if (pokemonView !== 'party') setActivePanel(p => (p === 'coverage' || p === 'presets') ? null : p);
    }, [pokemonView]);

    // Persist filter and sort preferences across sessions
    useEffect(() => { safeLocalStorageSet('pta35-pokemon-filter-type', filter.type); }, [filter.type]);
    useEffect(() => { safeLocalStorageSet('pta35-pokemon-sort-dir', sortDir); }, [sortDir]);
    useEffect(() => { safeLocalStorageSet('pta35-pokemon-sort-by', lastSortBy); }, [lastSortBy]);

    // Close the More menu when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (moreMenuRef.current && !moreMenuRef.current.contains(event.target)) {
                setShowMoreMenu(false);
            }
        };

        if (showMoreMenu) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showMoreMenu]);

    // The file or clipboard comes from outside the app, so show what's in it before adding it
    const confirmImportPokemon = (pokemon, isOwn) => {
        const toParty = pokemonView === 'party' && party.length < MAX_PARTY_SIZE;
        const destination = toParty ? 'Party' : 'Reserve';
        const name = pokemon.name || pokemon.species || 'Pokémon';
        showConfirm({
            title: 'Import this Pokémon?',
            message: [
                `Name: ${name}`,
                `Species: ${pokemon.species || 'Unknown'}`,
                `Type: ${(pokemon.types || []).join(' / ') || 'Unknown'}`,
                `Nature: ${pokemon.nature || 'Unknown'}`,
                `Max HP: ${calculatePokemonHP(pokemon)}`,
                `Moves: ${(pokemon.moves || []).map(m => m.name).join(', ') || 'None'}`,
                '',
                pokemonView === 'party' && !toParty ? 'Your party is full, so it will be added to your Reserve.' : `It will be added to your ${destination}.`,
                ...(isOwn ? [] : ['', 'This export does not say it was made by PTA3.5 Dex. If it comes from PTA Dex or PTA3 Dex, its stats and moves use different rules.'])
            ].join('\n'),
            confirmLabel: 'Add Pokémon',
            onConfirm: () => {
                importPokemon(pokemon, pokemonView === 'party');
                toast.success(`${name} was added to your ${destination}!`);
            }
        });
    };

    // Handle file import
    const handleFileImport = (event) => {
        const file = event.target.files[0];
        if (!file) return;

        // Security: Check file size before reading
        if (file.size > MAX_POKEMON_IMPORT_BYTES) {
            toast.error('File too large. Maximum file size is 100KB.');
            event.target.value = '';
            setShowMoreMenu(false);
            return;
        }

        // Security: Check file type
        if (!file.name.endsWith('.json') && file.type !== 'application/json') {
            toast.error('Invalid file type. Please select a JSON file.');
            event.target.value = '';
            setShowMoreMenu(false);
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const pokemon = importSinglePokemon(e.target.result);
                if (pokemon) {
                    confirmImportPokemon(pokemon, isOwnPokemonExport(e.target.result));
                }
            } catch (err) {
                toast.error('Error reading file: ' + err.message);
            }
        };
        reader.readAsText(file);
        event.target.value = ''; // Reset input
        setShowMoreMenu(false);
    };

    // Handle clipboard import
    const handleClipboardImport = async () => {
        try {
            const text = await navigator.clipboard.readText();
            const pokemon = importSinglePokemon(text);
            if (pokemon) {
                confirmImportPokemon(pokemon, isOwnPokemonExport(text));
            } else {
                toast.error('Invalid Pokemon data in clipboard. Make sure you copied a valid PTA Pokemon export.');
            }
        } catch (err) {
            toast.error('Could not read from clipboard. Please use the file import option instead.');
        }
        setShowMoreMenu(false);
    };

    // Current pokemon list based on view
    const currentList = pokemonView === 'party' ? party : reserve;

    // Filtered list (sorting is done via sortPokemonList action, not here)
    const filteredList = useMemo(() => {
        let result = [...currentList];

        // Search filter
        if (filter.search.trim()) {
            const query = filter.search.toLowerCase();
            result = result.filter(p =>
                (p.name || '').toLowerCase().includes(query) ||
                (p.species || '').toLowerCase().includes(query) ||
                p.types?.some(t => t.toLowerCase().includes(query))
            );
        }

        // Type filter
        if (filter.type) {
            result = result.filter(p =>
                p.types?.some(t => t.toLowerCase() === filter.type.toLowerCase())
            );
        }

        return result;
    }, [currentList, filter]);

    const handleAddPokemon = () => {
        addPokemon();
    };

    // Handle sort action - sorts the actual data
    const handleSort = (sortBy, direction) => {
        if (sortBy) {
            setLastSortBy(sortBy);
            sortPokemonList(pokemonView === 'party', sortBy, direction || sortDir);
        }
    };

    return (
        <div>
            <h2 className="section-title">Pokemon</h2>
            <p className="section-description">
                Party Pokémon travel with you (max {MAX_PARTY_SIZE}). Reserve stores additional Pokémon for later.
            </p>

            {/* View Toggle — positioned so the More menu lines up with the whole row; on mobile
                its button wraps to the left edge and the menu would run off the screen */}
            <div style={{ position: 'relative', display: 'flex', gap: '10px', marginBottom: '15px', flexWrap: 'wrap', alignItems: 'center' }}>
                <div className="tabs" role="tablist" aria-label="Party or reserve" onKeyDown={onTabKeyDown} style={{ flex: 1 }}>
                    <button
                        className={`tab ${pokemonView === 'party' ? 'active' : ''}`} role="tab" aria-selected={pokemonView === 'party'} tabIndex={pokemonView === 'party' ? 0 : -1}
                        onClick={() => setPokemonView('party')}
                    >
                        Party ({party.length}/{MAX_PARTY_SIZE})
                    </button>
                    <button
                        className={`tab ${pokemonView === 'reserve' ? 'active' : ''}`} role="tab" aria-selected={pokemonView === 'reserve'} tabIndex={pokemonView === 'reserve' ? 0 : -1}
                        onClick={() => setPokemonView('reserve')}
                    >
                        Reserve ({reserve.length})
                    </button>
                </div>

                <button
                    onClick={handleAddPokemon}
                    className="btn btn-purple"
                    style={{ padding: '10px 20px' }}
                >
                    + Add Pokémon
                </button>

                <button
                    onClick={() => {
                        if (compareMode) {
                            exitCompareMode();
                        } else {
                            setCompareMode(true);
                            setCompareSelected([]);
                        }
                    }}
                    className={`btn ${compareMode ? 'btn-purple' : 'btn-secondary'}`}
                    style={{ padding: '10px 16px' }}
                    title="Compare two Pokémon side by side"
                >
                    {compareMode ? 'Exit Compare' : 'Compare'}
                </button>

                {compareMode && compareSelected.length === 2 && (
                    <button
                        onClick={() => { openComparison(compareSelected[0], compareSelected[1]); exitCompareMode(); }}
                        className="btn btn-purple"
                        style={{ padding: '10px 16px' }}
                    >
                        View Comparison →
                    </button>
                )}

                {/* Less frequent actions */}
                <div ref={moreMenuRef} onKeyDown={(e) => { if (e.key === 'Escape') setShowMoreMenu(false); }}>
                    <button
                        onClick={() => setShowMoreMenu(v => !v)}
                        className="btn btn-secondary"
                        style={{ padding: '10px 16px' }}
                        aria-expanded={showMoreMenu}
                        title="Import, presets and custom species"
                    >
                        ⋯ More
                    </button>
                    {showMoreMenu && (
                        <div className="pokemon-import-dropdown" style={{
                            position: 'absolute', top: '100%', right: 0, marginTop: '4px', borderRadius: '8px',
                            boxShadow: 'var(--shadow-md)', minWidth: '240px', zIndex: 100, overflow: 'hidden'
                        }}>
                            {[
                                outdatedCount > 0 && { label: `⬆️ Update ${outdatedCount} Pokémon to PTA3.5`, onClick: () => updateToRules() },
                                { label: '📄 Import Pokémon from File', onClick: () => fileInputRef.current?.click() },
                                { label: '📋 Import Pokémon from Clipboard', onClick: handleClipboardImport },
                                pokemonView === 'party' && { label: `⭐ Party Presets${partyPresets.length ? ` (${partyPresets.length})` : ''}`, onClick: () => setActivePanel(p => p === 'presets' ? null : 'presets') },
                                { label: '↓ Import Custom Species', onClick: () => customSpeciesFileRef.current?.click() },
                                customSpecies.length > 0 && { label: `↑ Export Custom Species (${customSpecies.length})`, onClick: handleExportCustomSpecies }
                            ].filter(Boolean).map(({ label, onClick }) => (
                                <button
                                    key={label}
                                    onClick={() => { onClick(); setShowMoreMenu(false); }}
                                    className="pokemon-import-option"
                                    style={{ display: 'block', width: '100%', padding: '12px 14px', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left', fontSize: '14px', transition: 'background 0.15s' }}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    )}
                    <input ref={fileInputRef} id="import-pokemon-file" type="file" accept=".json" onChange={handleFileImport} style={{ display: 'none' }} />
                    <input ref={customSpeciesFileRef} type="file" accept=".json" onChange={handleImportCustomSpecies} style={{ display: 'none' }} />
                </div>
            </div>

            {/* Tools toolbar — Search / Coverage */}
            <div style={{ display: 'flex', gap: '6px', marginBottom: '12px', flexWrap: 'wrap' }}>
                <button
                    onClick={() => setActivePanel(p => p === 'search' ? null : 'search')}
                    aria-pressed={activePanel === 'search'}
                    style={{
                        padding: '6px 13px', borderRadius: '20px', cursor: 'pointer',
                        border: `1.5px solid ${activePanel === 'search' ? '#667eea' : 'var(--border-medium)'}`,
                        background: activePanel === 'search' ? '#5a67d8' : 'var(--input-bg)',
                        color: activePanel === 'search' ? 'white' : 'var(--text-primary)',
                        fontSize: '12px', fontWeight: 'bold',
                        display: 'flex', alignItems: 'center', gap: '5px'
                    }}
                >
                    🔍 Search
                    {(filter.search || filter.type) && (
                        <span style={{ background: activePanel === 'search' ? 'rgba(255,255,255,0.35)' : '#dc3545', color: 'white', borderRadius: '8px', padding: '0 5px', fontSize: '10px', fontWeight: 'bold' }}>
                            {[filter.search && '✓', filter.type && filter.type].filter(Boolean).join(' ')}
                        </span>
                    )}
                </button>

                {pokemonView === 'party' && party.length > 0 && (
                    <button
                        onClick={() => setActivePanel(p => p === 'coverage' ? null : 'coverage')}
                        aria-pressed={activePanel === 'coverage'}
                        style={{
                            padding: '6px 13px', borderRadius: '20px', cursor: 'pointer',
                            border: `1.5px solid ${activePanel === 'coverage' ? '#2196f3' : 'var(--border-medium)'}`,
                            background: activePanel === 'coverage' ? '#2196f3' : 'var(--input-bg)',
                            color: activePanel === 'coverage' ? 'white' : 'var(--text-primary)',
                            fontSize: '12px', fontWeight: 'bold',
                            display: 'flex', alignItems: 'center', gap: '5px'
                        }}
                    >
                        📊 Coverage
                    </button>
                )}
            </div>

            {/* Search panel */}
            {activePanel === 'search' && (
                <div className="section-card" style={{ marginBottom: '15px' }}>
                    <div style={{ marginBottom: '12px' }}>
                        <input
                            type="text"
                            placeholder="Search by name, species, or type..."
                            value={filter.search}
                            onChange={(e) => setFilter(prev => ({ ...prev, search: e.target.value }))}
                            style={{
                                width: '100%',
                                padding: '10px 15px',
                                borderRadius: '8px',
                                border: '2px solid var(--border-medium)',
                                fontSize: '14px',
                                background: 'var(--input-bg)',
                                color: 'var(--text-primary)'
                            }}
                        />
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                        <select aria-label="Filter by type"
                            value={filter.type}
                            onChange={(e) => setFilter(prev => ({ ...prev, type: e.target.value }))}
                            style={{
                                padding: '8px 12px', borderRadius: '6px',
                                border: '1px solid var(--border-medium)', fontSize: '13px',
                                background: filter.type ? getTypeColor(filter.type) : 'var(--input-bg)',
                                color: filter.type ? 'white' : 'var(--text-primary)'
                            }}
                        >
                            <option value="">All Types</option>
                            {POKEMON_TYPES.map(type => (
                                <option key={type} value={type}>{type}</option>
                            ))}
                        </select>
                        <select aria-label="Sort Pokémon"
                            value=""
                            onChange={(e) => handleSort(e.target.value)}
                            style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', fontSize: '13px', background: 'var(--input-bg)', color: 'var(--text-primary)' }}
                        >
                            <option value="">Sort by...</option>
                            <option value="name">Name</option>
                            <option value="species">Species</option>
                            <option value="type">Type</option>
                        </select>
                        <button
                            onClick={() => {
                                const newDir = sortDir === 'asc' ? 'desc' : 'asc';
                                setSortDir(newDir);
                                if (lastSortBy) handleSort(lastSortBy, newDir);
                            }}
                            style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', cursor: 'pointer', fontSize: '13px', color: 'var(--text-primary)' }}
                        >
                            {sortDir === 'asc' ? 'A-Z' : 'Z-A'}
                        </button>
                        {(filter.search || filter.type) && (
                            <button
                                onClick={() => setFilter({ search: '', type: '' })}
                                style={{ padding: '8px 12px', borderRadius: '6px', border: 'none', background: '#dc3545', color: 'white', cursor: 'pointer', fontSize: '13px' }}
                            >
                                Clear
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Coverage panel */}
            {activePanel === 'coverage' && pokemonView === 'party' && party.length > 0 && teamCoverage && (
                <div className="section-card" style={{ marginBottom: '15px' }}>
                    {/* Defensive weaknesses */}
                    <div style={{ marginBottom: '14px' }}>
                        <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                            🛡 Defensive Weaknesses
                        </div>
                        {(() => {
                            const sorted = POKEMON_TYPES
                                .filter(t => teamCoverage.weakCount[t])
                                .sort((a, b) => (teamCoverage.weakCount[b] || 0) - (teamCoverage.weakCount[a] || 0));
                            if (!sorted.length) return (
                                <span style={{ fontSize: '12px', color: '#4caf50' }}>✅ No shared weaknesses!</span>
                            );
                            return (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                    {sorted.map(t => (
                                        <span key={t} style={{
                                            padding: '3px 8px', borderRadius: '10px',
                                            background: getTypeColor(t), color: 'white',
                                            fontSize: '11px', fontWeight: 'bold',
                                            display: 'flex', alignItems: 'center', gap: '4px'
                                        }}>
                                            {t}
                                            <span style={{ background: 'rgba(0,0,0,0.3)', borderRadius: '8px', padding: '0 4px', fontSize: '10px' }}>
                                                ×{teamCoverage.weakCount[t]}
                                            </span>
                                        </span>
                                    ))}
                                </div>
                            );
                        })()}
                    </div>

                    {/* Immunities */}
                    {Object.keys(teamCoverage.immuneCount).length > 0 && (
                        <div style={{ marginBottom: '14px' }}>
                            <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                ⬛ Immunities
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                {POKEMON_TYPES.filter(t => teamCoverage.immuneCount[t]).map(t => (
                                    <span key={t} style={{
                                        padding: '3px 8px', borderRadius: '10px',
                                        background: '#333', color: 'white',
                                        fontSize: '11px', fontWeight: 'bold',
                                        display: 'flex', alignItems: 'center', gap: '4px'
                                    }}>
                                        {t}
                                        <span style={{ background: 'rgba(255,255,255,0.2)', borderRadius: '8px', padding: '0 4px', fontSize: '10px' }}>
                                            ×{teamCoverage.immuneCount[t]}
                                        </span>
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Offensive coverage */}
                    <div>
                        <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                            ⚔️ Offensive Coverage (STAB + Move Types)
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                            {POKEMON_TYPES.map(t => {
                                const covered = teamCoverage.offenseTypes.has(t);
                                return (
                                    <span key={t} style={{
                                        padding: '3px 8px', borderRadius: '10px',
                                        background: covered ? getTypeColor(t) : 'var(--border-medium)',
                                        color: covered ? 'white' : 'var(--text-muted)',
                                        fontSize: '11px', fontWeight: covered ? 'bold' : 'normal',
                                        opacity: covered ? 1 : 0.5
                                    }}>
                                        {t}
                                    </span>
                                );
                            })}
                        </div>
                        {teamCoverage.offenseTypes.size < POKEMON_TYPES.length && (
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '6px' }}>
                                Missing: {POKEMON_TYPES.filter(t => !teamCoverage.offenseTypes.has(t)).join(', ')}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Presets panel */}
            {activePanel === 'presets' && pokemonView === 'party' && (
                <div className="section-card" style={{ marginBottom: '15px' }}>
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                        <input
                            type="text"
                            value={presetName}
                            onChange={(e) => setPresetName(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSavePreset()}
                            placeholder="Preset name (e.g. Cave Team)"
                            style={{
                                flex: 1, padding: '8px 10px', borderRadius: '6px',
                                border: '1px solid var(--border-medium)',
                                background: 'var(--input-bg)', color: 'var(--text-primary)', fontSize: '13px'
                            }}
                        />
                        <button
                            onClick={handleSavePreset}
                            style={{ padding: '8px 14px', background: '#5a67d8', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold', whiteSpace: 'nowrap' }}
                        >
                            Save Party
                        </button>
                    </div>
                    {partyPresets.length === 0 ? (
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', padding: '8px' }}>
                            No presets saved yet.
                        </div>
                    ) : (
                        <div style={{ display: 'grid', gap: '6px' }}>
                            {partyPresets.map(preset => {
                                const allPokemon = [...party, ...reserve];
                                const members = preset.pokemonIds.map(id => allPokemon.find(p => p.id === id)).filter(Boolean);
                                return (
                                    <div key={preset.id} style={{
                                        display: 'flex', alignItems: 'center', gap: '8px',
                                        padding: '8px 10px', borderRadius: '6px',
                                        background: 'var(--input-bg)', border: '1px solid var(--border-medium)'
                                    }}>
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ fontWeight: 'bold', fontSize: '13px' }}>{preset.name}</div>
                                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {members.length ? members.map(p => p.name || p.species).join(', ') : '(pokemon not found)'}
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => handleLoadPreset(preset)}
                                            style={{ padding: '5px 10px', background: '#4caf50', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold', whiteSpace: 'nowrap' }}
                                        >
                                            Load
                                        </button>
                                        <button
                                            onClick={() => handleDeletePreset(preset.id)}
                                            style={{ padding: '5px 8px', background: '#f44336', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '11px' }}
                                            title="Delete preset"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Pokemon List */}
            {filteredList.length === 0 ? (
                <div className="empty-state" style={{ marginTop: '10px' }}>
                    {currentList.length === 0 ? (
                        <>
                            <span className="empty-state-icon">
                                {pokemonView === 'party' ? '🎮' : '📦'}
                            </span>
                            <p className="empty-state-title">
                                {pokemonView === 'party' ? 'No Pokémon in your party' : 'Reserve is empty'}
                            </p>
                            <p className="empty-state-description">
                                {pokemonView === 'party'
                                    ? trainer.level === 0
                                        ? 'Build your team here. Party holds up to 6 Pokémon; extras go to Reserve.'
                                        : 'Add Pokémon to your party to take them on your adventure!'
                                    : 'Move Pokémon here from your party, or add new ones to store them.'}
                            </p>
                            <button
                                onClick={handleAddPokemon}
                                className="btn btn-purple"
                                style={{ marginTop: '16px' }}
                            >
                                + Add Your First Pokémon
                            </button>
                        </>
                    ) : (
                        <>
                            <span className="empty-state-icon">🔍</span>
                            <p className="empty-state-title">No matches found</p>
                            <p className="empty-state-description">
                                Try a different search term or clear the filters.
                            </p>
                            <button
                                onClick={() => setFilter({ search: '', type: '' })}
                                className="btn btn-secondary"
                                style={{ marginTop: '12px' }}
                            >
                                Clear Filters
                            </button>
                        </>
                    )}
                </div>
            ) : (
                <div className="pokemon-roster-grid">
                    {filteredList.map((pokemon) => {
                        // Use actual position in unfiltered list for move up/down
                        const actualIndex = currentList.findIndex(p => p.id === pokemon.id);
                        return (
                            <PokemonCard
                                key={pokemon.id}
                                pokemon={pokemon}
                                isEditing={editingPokemonId === pokemon.id}
                                {...getCardCallbacks(pokemon.id)}
                                isInParty={pokemonView === 'party'}
                                canMoveToParty={pokemonView === 'reserve' && party.length < MAX_PARTY_SIZE}
                                canMoveUp={actualIndex > 0}
                                canMoveDown={actualIndex < currentList.length - 1}
                                evolvePokemon={evolveCard}
                                devolvePokemon={devolveCard}
                                isDragging={dragId === pokemon.id}
                                isDragOver={dragOverId === pokemon.id}
                                onDragStart={handleDragStart}
                                onDragOver={handleDragOver}
                                onDrop={handleDrop}
                                onDragEnd={handleDragEnd}
                                compareMode={compareMode}
                                isCompareSelected={compareSelected.includes(pokemon.id)}
                                onToggleCompare={toggleCompareSelect}
                            />
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default PokemonTab;
