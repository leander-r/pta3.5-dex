// ============================================================
// Custom Species Modal Component
// ============================================================
// Modal for creating custom Pokemon species for homebrew/newer Pokemon

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { getTypeColor } from '../../utils/typeUtils.js';
import { GAME_DATA } from '../../data/configs.js';
import { MONSTER_DICE } from '../../data/constants.js';
import { POKEMON_TYPES } from '../../data/typeChart.js';
import useModalKeyboard from '../../hooks/useModalKeyboard.js';
import { usePokedex, useConfirmModal, useModal } from '../../contexts/index.js';
import toast from '../../utils/toast.js';
import MoveCategoryIcon from '../common/MoveCategoryIcon.jsx';
import EmptyState from '../common/EmptyState.jsx';

const TYPE_LIST = [
    'Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice',
    'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug',
    'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'
];

// PTA3 species HP is a fixed Pokédex value with a much wider range than the combat
// stats — the official dex tops out around 156 for non-legendaries — while
// ATK/DEF/SATK/SDEF/SPD stay in the low-to-mid 20s (p99 ≈ 16). One shared cap for
// both would either truncate legitimate HP entries or let combat stats run wild.
const MAX_SPECIES_HP = 300;
const MAX_SPECIES_STAT = 30;

const DEFAULT_SPECIES = {
    species: '',
    types: ['Normal'],
    baseStats: { hp: 35, atk: 8, def: 8, satk: 8, sdef: 8, spd: 8 },
    abilities: { basic: [], adv: [], high: [] },
    levelUpMoves: [],
    eggMoves: [],
    tutorMoves: [],
    skills: [],
    evolvesTo: [],
    evolvesFrom: null,
    monsterDie: 'd8',
    isCustom: true
};

const KNOWN_CAPABILITIES = [
    'Alluring', 'Amorphous', 'Beached', 'Burrow', 'Chilled', 'Climber',
    'Firestarter', 'Flight', 'Flopper', 'Fountain', 'Genetic Relation',
    'Gilled', 'Glow', 'Groundshaper', 'Guster', 'Heater', 'Hover',
    'Impenetrable', 'Inflatable', 'Intelligence', 'Invisibility', 'Magnetic',
    'Mind Lock', 'Mindslaver', 'Modular', 'Phasing', 'Power of the Land',
    'Reach', 'Repulsive', 'Shrinkable', 'Sinker', 'Sprouter', 'Stealth',
    'Strength', 'Swimmer', 'Telepath', 'Telekinetic', 'Threaded', 'Tough Cookie',
    'Tracker', 'Wired', 'Zapper'
];

const EVOLUTION_METHODS = [
    { value: 'level', label: 'Level' },
    { value: 'stone', label: 'Evolution Stone' },
    { value: 'trade', label: 'Trade' },
    { value: 'happiness', label: 'Happiness' },
    { value: 'other', label: 'Other/Special' }
];

const EVOLUTION_STONES = [
    'Fire Stone',
    'Water Stone',
    'Thunder Stone',
    'Leaf Stone',
    'Moon Stone',
    'Sun Stone',
    'Shiny Stone',
    'Dusk Stone',
    'Dawn Stone',
    'Ice Stone',
    'Oval Stone',
    'Everstone'
];

const CustomSpeciesModal = () => {
    // Get state from contexts
    const { showCustomSpeciesModal, setShowCustomSpeciesModal, editingCustomSpeciesId, setEditingCustomSpeciesId } = useModal();
    const { showConfirm } = useConfirmModal();
    const { customSpecies, setCustomSpecies, pokedex } = usePokedex();

    const [species, setSpecies] = useState({ ...DEFAULT_SPECIES });
    const [editingIndex, setEditingIndex] = useState(null);

    // Ability picker state
    const [abilityFilter, setAbilityFilter] = useState({ search: '', tier: null });
    const [showAbilityPicker, setShowAbilityPicker] = useState(null); // 'basic', 'adv', 'high', or null

    // Move picker state
    const [moveFilter, setMoveFilter] = useState({ search: '', type: '', category: '' });
    const [showMovePicker, setShowMovePicker] = useState(false);
    const [pendingMoveLevel, setPendingMoveLevel] = useState(1);

    // Capability editor state
    const [capabilitySearch, setCapabilitySearch] = useState('');
    const [customCapabilityInput, setCustomCapabilityInput] = useState('');

    // Get total counts for display
    const totalAbilities = Object.keys(GAME_DATA.abilities || {}).length;
    const totalMoves = Object.keys(GAME_DATA.moves || {}).length;

    // Filter abilities
    const filteredAbilities = useMemo(() => {
        const abilities = Object.entries(GAME_DATA.abilities || {});
        return abilities
            .filter(([name, desc]) => {
                if (!abilityFilter.search) return true;
                const searchLower = abilityFilter.search.toLowerCase();
                return name.toLowerCase().includes(searchLower) ||
                    (desc && desc.toLowerCase().includes(searchLower));
            })
            .sort((a, b) => a[0].localeCompare(b[0]));
    }, [abilityFilter.search]);

    // Filter moves
    const filteredMoves = useMemo(() => {
        const moves = Object.entries(GAME_DATA.moves || {});
        return moves
            .filter(([name, data]) => {
                const matchesSearch = !moveFilter.search ||
                    name.toLowerCase().includes(moveFilter.search.toLowerCase()) ||
                    (data.effect && data.effect.toLowerCase().includes(moveFilter.search.toLowerCase()));
                const matchesType = !moveFilter.type || data.type === moveFilter.type;
                const matchesCategory = !moveFilter.category || data.category === moveFilter.category;
                return matchesSearch && matchesType && matchesCategory;
            })
            .sort((a, b) => a[0].localeCompare(b[0]));
    }, [moveFilter]);

    // Auto-load species for editing when modal opens with an ID
    useEffect(() => {
        if (showCustomSpeciesModal && editingCustomSpeciesId && customSpecies) {
            const index = customSpecies.findIndex(s => s.id === editingCustomSpeciesId);
            if (index !== -1) {
                const speciesData = customSpecies[index];
                setSpecies({
                    ...DEFAULT_SPECIES,
                    ...speciesData,
                    abilities: {
                        basic: speciesData.abilities?.basic || [],
                        adv: speciesData.abilities?.adv || [],
                        high: speciesData.abilities?.high || []
                    },
                    levelUpMoves: speciesData.levelUpMoves || [],
                    skills: Array.isArray(speciesData.skills) ? speciesData.skills : [],
                    evolvesTo: speciesData.evolvesTo || [],
                    evolvesFrom: speciesData.evolvesFrom || null
                });
                setEditingIndex(index);
            }
        }
    }, [showCustomSpeciesModal, editingCustomSpeciesId, customSpecies]);

    const doClose = useCallback(() => {
        setShowCustomSpeciesModal(false);
        setSpecies({ ...DEFAULT_SPECIES });
        setEditingIndex(null);
        setAbilityFilter({ search: '', tier: null });
        setMoveFilter({ search: '', type: '', category: '' });
        setShowAbilityPicker(null);
        setShowMovePicker(false);
        if (setEditingCustomSpeciesId) {
            setEditingCustomSpeciesId(null);
        }
    }, [setShowCustomSpeciesModal, setEditingCustomSpeciesId]);

    // Warn if the user tries to close a form that has partially filled data
    const handleClose = useCallback(() => {
        const hasUnsaved = species.species.trim() || species.types.join(',') !== 'Normal' ||
            species.abilities.basic.length > 0 || species.levelUpMoves.length > 0;
        if (hasUnsaved && editingIndex === null) {
            showConfirm({
                title: 'Discard new species?',
                message: 'You have unsaved changes to this new species. Close without saving?',
                confirmLabel: 'Discard',
                danger: true,
                onConfirm: doClose,
            });
        } else {
            doClose();
        }
    }, [species, editingIndex, showConfirm, doClose]);

    const { modalRef } = useModalKeyboard(showCustomSpeciesModal, handleClose);

    if (!showCustomSpeciesModal) return null;

    const handleSaveSpecies = () => {
        if (!species.species.trim()) {
            toast.warning('Species name is required!');
            return;
        }

        // Block a name collision with an official Pokédex entry — species lookups by name
        // happen all over the app (species picker, stat/move lookups, etc.) and always
        // resolve to the official entry first, so a custom species sharing that name would
        // be silently masked and its data never actually used.
        const officialMatch = (pokedex || []).some(p =>
            p.species?.toLowerCase() === species.species.trim().toLowerCase()
        );
        if (officialMatch) {
            toast.warning(`"${species.species.trim()}" is already an official Pokédex species. To make a variant of it, give it a distinguishing name — e.g. "${species.species.trim()} (Shadow)" — the same way official regional forms are named.`);
            return;
        }

        const existingIndex = customSpecies.findIndex(s =>
            s.species.toLowerCase() === species.species.toLowerCase() &&
            (editingIndex === null || customSpecies.indexOf(s) !== editingIndex)
        );
        if (existingIndex !== -1) {
            toast.warning('A custom species with this name already exists!');
            return;
        }

        const cleanedSpecies = {
            ...species,
            id: editingIndex !== null ? customSpecies[editingIndex].id : 'custom-' + Date.now(),
            isCustom: true
        };

        if (editingIndex !== null) {
            const updated = [...customSpecies];
            updated[editingIndex] = cleanedSpecies;
            setCustomSpecies(updated);
        } else {
            setCustomSpecies([...customSpecies, cleanedSpecies]);
        }

        // Close directly — handleClose() re-runs the "unsaved changes?" heuristic
        // against the species state we just successfully saved, which would always
        // be truthy here and pop a bogus "Discard new species?" prompt right after save.
        doClose();
    };

    const handleEditSpecies = (index) => {
        const speciesData = customSpecies[index];
        setSpecies({
            ...DEFAULT_SPECIES,
            ...speciesData,
            abilities: {
                basic: speciesData.abilities?.basic || [],
                adv: speciesData.abilities?.adv || [],
                high: speciesData.abilities?.high || []
            },
            levelUpMoves: speciesData.levelUpMoves || [],
            skills: Array.isArray(speciesData.skills) ? speciesData.skills : [],
            evolvesTo: speciesData.evolvesTo || [],
            evolvesFrom: speciesData.evolvesFrom || null
        });
        setEditingIndex(index);
    };

    // Capability helpers
    const addCapability = (name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        const currentSkills = Array.isArray(species.skills) ? species.skills : [];
        if (currentSkills.includes(trimmed)) return;
        setSpecies(prev => ({ ...prev, skills: [...currentSkills, trimmed] }));
    };
    const removeCapability = (idx) => {
        const currentSkills = Array.isArray(species.skills) ? species.skills : [];
        setSpecies(prev => ({ ...prev, skills: currentSkills.filter((_, i) => i !== idx) }));
    };

    // Evolution helpers
    const addEvolution = () => {
        setSpecies(prev => ({
            ...prev,
            evolvesTo: [...prev.evolvesTo, { species: '', method: 'level', requirement: '' }]
        }));
    };

    const updateEvolution = (index, field, value) => {
        setSpecies(prev => ({
            ...prev,
            evolvesTo: prev.evolvesTo.map((evo, i) =>
                i === index ? { ...evo, [field]: value } : evo
            )
        }));
    };

    const removeEvolution = (index) => {
        setSpecies(prev => ({
            ...prev,
            evolvesTo: prev.evolvesTo.filter((_, i) => i !== index)
        }));
    };

    const updateEvolvesFrom = (field, value) => {
        if (!value && field === 'species') {
            setSpecies(prev => ({ ...prev, evolvesFrom: null }));
        } else {
            setSpecies(prev => ({
                ...prev,
                evolvesFrom: { ...(prev.evolvesFrom || { species: '', method: 'level', requirement: '' }), [field]: value }
            }));
        }
    };

    const handleDeleteSpecies = (index) => {
        showConfirm({
            title: 'Delete Species',
            message: `Delete custom species "${customSpecies[index].species}"?`,
            danger: true,
            onConfirm: () => {
                const updated = customSpecies.filter((_, i) => i !== index);
                setCustomSpecies(updated);
            }
        });
    };

    const updateStat = (stat, value) => {
        const numValue = parseInt(value, 10) || 0;
        const max = stat === 'hp' ? MAX_SPECIES_HP : MAX_SPECIES_STAT;
        setSpecies(prev => ({
            ...prev,
            baseStats: { ...prev.baseStats, [stat]: Math.max(1, Math.min(max, numValue)) }
        }));
    };

    const addAbility = (tier, ability) => {
        if (!ability || species.abilities[tier].includes(ability)) return;
        setSpecies(prev => ({
            ...prev,
            abilities: {
                ...prev.abilities,
                [tier]: [...prev.abilities[tier], ability]
            }
        }));
    };

    const removeAbility = (tier, index) => {
        setSpecies(prev => ({
            ...prev,
            abilities: {
                ...prev.abilities,
                [tier]: prev.abilities[tier].filter((_, i) => i !== index)
            }
        }));
    };

    const addLevelUpMove = (moveName) => {
        if (!moveName) return;
        if (species.levelUpMoves.some(m => m.move === moveName)) {
            toast.warning('This move is already in the level-up list!');
            return;
        }
        setSpecies(prev => ({
            ...prev,
            levelUpMoves: [...prev.levelUpMoves, { level: pendingMoveLevel, move: moveName }]
                .sort((a, b) => a.level - b.level)
        }));
    };

    const removeLevelUpMove = (index) => {
        setSpecies(prev => ({
            ...prev,
            levelUpMoves: prev.levelUpMoves.filter((_, i) => i !== index)
        }));
    };

    const statColors = {
        hp: '#4caf50',
        atk: '#f44336',
        def: '#ff9800',
        satk: '#2196f3',
        sdef: '#9c27b0',
        spd: '#e91e63'
    };

    return (
        <div className="modal-overlay" onClick={handleClose} role="presentation">
            <div
                ref={modalRef}
                className="modal"
                onClick={(e) => e.stopPropagation()}
                style={{ maxWidth: '700px', maxHeight: '90vh', overflow: 'auto' }}
                role="dialog"
                aria-modal="true"
                aria-labelledby="custom-species-modal-title"
            >
                <div
                    className="modal-header"
                    style={{
                        background: 'var(--gradient-purple)',
                        color: 'white',
                        margin: '-25px -25px 20px -25px',
                        padding: '18px 20px',
                        borderRadius: '17px 17px 0 0',
                        borderBottom: 'none'
                    }}
                >
                    <h3
                        id="custom-species-modal-title"
                        style={{
                            color: 'white',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            margin: 0,
                            fontSize: '18px',
                            fontWeight: '800',
                            textShadow: '0 1px 2px rgba(0,0,0,0.2)'
                        }}
                    >
                        <span style={{ fontSize: '22px' }}>🧬</span>
                        {editingIndex !== null ? 'Edit Custom Species' : 'Create Custom Species'}
                    </h3>
                    <button
                        onClick={handleClose}
                        className="modal-close-btn"
                        aria-label="Close modal"
                        title="Close"
                        style={{
                            background: 'rgba(255,255,255,0.2)',
                            border: '2px solid rgba(255,255,255,0.3)',
                            fontSize: '18px',
                            cursor: 'pointer',
                            color: 'white',
                            borderRadius: '50%',
                            width: '36px',
                            height: '36px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.2s ease',
                            fontWeight: 'bold'
                        }}
                    >
                        ×
                    </button>
                </div>
                <div className="modal-content">
                    {/* Data Status */}
                    <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginBottom: '10px' }}>
                        Game Data: {totalMoves} moves, {totalAbilities} abilities loaded
                    </div>

                    {/* Existing Custom Species List */}
                    {customSpecies.length > 0 && editingIndex === null && (
                        <div style={{ marginBottom: '20px', padding: '10px', background: 'var(--bg-secondary, #f5f5f5)', borderRadius: '8px' }}>
                            <div style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '8px', color: 'var(--purple-text)' }}>
                                Your Custom Species ({customSpecies.length})
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                {customSpecies.map((s, idx) => (
                                    <div key={s.id || idx} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 8px', background: 'var(--bg-primary, white)', borderRadius: '4px', fontSize: '12px' }}>
                                        <span>{s.species}</span>
                                        <button onClick={() => handleEditSpecies(idx)} style={{ background: '#5a67d8', color: 'white', border: 'none', borderRadius: '3px', padding: '2px 6px', cursor: 'pointer', fontSize: '10px' }}>Edit</button>
                                        <button onClick={() => handleDeleteSpecies(idx)} style={{ background: '#f44336', color: 'white', border: 'none', borderRadius: '3px', padding: '2px 6px', cursor: 'pointer', fontSize: '10px' }} aria-label={`Delete ${s.species}`}>×</button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Species Name */}
                    <div className="form-group">
                        <label>Species Name *</label>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                            The name of this Pokémon species (e.g., Sprigatito, Fuecoco). This will appear in the species dropdown.
                        </div>
                        <input aria-label="Species name" type="text" value={species.species} onChange={(e) => setSpecies(prev => ({ ...prev, species: e.target.value }))} placeholder="e.g., Sprigatito" required aria-required="true" />
                    </div>

                    {/* Types */}
                    <div className="grid-responsive-2 gap-sm">
                        <div className="form-group">
                            <label>Primary Type *</label>
                            <select aria-label="Primary Type" value={species.types[0]} onChange={(e) => setSpecies(prev => ({ ...prev, types: [e.target.value, prev.types[1]].filter(Boolean) }))}>
                                {TYPE_LIST.map(type => <option key={type} value={type}>{type}</option>)}
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Secondary Type</label>
                            <select aria-label="Secondary Type" value={species.types[1] || ''} onChange={(e) => setSpecies(prev => ({ ...prev, types: e.target.value ? [prev.types[0], e.target.value] : [prev.types[0]] }))}>
                                <option value="">None</option>
                                {TYPE_LIST.filter(t => t !== species.types[0]).map(type => <option key={type} value={type}>{type}</option>)}
                            </select>
                        </div>
                    </div>

                    {/* Base Stats */}
                    <div className="form-group">
                        <label>Base Stats</label>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                            PTA3 stat values. HP is usually 20–50+; combat stats (ATK/DEF/SATK/SDEF/SPD) typically 1–15. Stats are fixed — they do not increase with level.
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                            {Object.entries(species.baseStats).map(([stat, value]) => (
                                <div key={stat} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span style={{ width: '45px', fontWeight: 'bold', fontSize: '11px', color: statColors[stat], textTransform: 'uppercase' }}>{stat}</span>
                                    <input aria-label={`Base ${stat.toUpperCase()}`} type="number" min="1" max={stat === 'hp' ? MAX_SPECIES_HP : MAX_SPECIES_STAT} value={value} onChange={(e) => updateStat(stat, e.target.value)} style={{ width: '60px', padding: '6px', borderRadius: '4px', border: `2px solid ${statColors[stat]}`, textAlign: 'center', fontWeight: 'bold' }} />
                                </div>
                            ))}
                        </div>
                        <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '6px' }}>BST: {Object.values(species.baseStats).reduce((a, b) => a + b, 0)}</div>
                    </div>

                    <div className="form-group">
                        <label>Monster Die</label>
                        <select aria-label="Monster Die" value={species.monsterDie || ''} onChange={(e) => setSpecies(prev => ({ ...prev, monsterDie: e.target.value }))} style={{ width: '100%', padding: '8px', borderRadius: '4px' }}>
                            {!species.monsterDie && <option value="">Not set</option>}
                            {MONSTER_DICE.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>

                    {/* Abilities */}
                    <div className="form-group">
                        <label>Ability Pool</label>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                            Available abilities trainers can choose from when catching this species.
                        </div>

                        {/* Selected abilities (combined from all tiers) */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '8px' }}>
                            {[...species.abilities.basic, ...species.abilities.adv, ...species.abilities.high].map((ability, idx) => {
                                // Determine which tier this ability is in for removal
                                const tier = species.abilities.basic.includes(ability) ? 'basic' :
                                             species.abilities.adv.includes(ability) ? 'adv' : 'high';
                                const tierIdx = species.abilities[tier].indexOf(ability);
                                return (
                                    <span key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', background: '#5a67d8', color: 'white', borderRadius: '12px', fontSize: '11px' }}>
                                        {ability}
                                        <button onClick={() => removeAbility(tier, tierIdx)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', padding: '0 2px', fontSize: '12px', lineHeight: 1 }} aria-label={`Remove ${ability}`}>×</button>
                                    </span>
                                );
                            })}
                            {[...species.abilities.basic, ...species.abilities.adv, ...species.abilities.high].length === 0 && (
                                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>No abilities added yet</span>
                            )}
                        </div>

                        {/* Add ability button */}
                        <button onClick={() => { setShowAbilityPicker(showAbilityPicker === 'basic' ? null : 'basic'); setAbilityFilter({ search: '' }); }} style={{ padding: '6px 12px', background: showAbilityPicker === 'basic' ? '#f44336' : '#667eea', color: 'white', border: 'none', borderRadius: '4px', fontSize: '11px', cursor: 'pointer' }}>
                            {showAbilityPicker === 'basic' ? 'Close' : '+ Add Ability'}
                        </button>

                        {/* Ability picker */}
                        {showAbilityPicker === 'basic' && (
                            <div style={{ marginTop: '8px', padding: '10px', background: 'var(--bg-secondary, #f5f5f5)', borderRadius: '8px' }}>
                                <input
                                    type="text"
                                    placeholder="Search abilities..."
                                    value={abilityFilter.search}
                                    onChange={(e) => setAbilityFilter({ search: e.target.value })}
                                    style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid var(--border-medium)', marginBottom: '8px', fontSize: '12px' }}
                                />
                                <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                                    Showing {filteredAbilities.length} of {totalAbilities} abilities
                                </div>
                                <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                                    {filteredAbilities.slice(0, 100).map(([name, desc]) => (
                                        <div
                                            key={name}
                                            onClick={() => { addAbility('basic', name); setShowAbilityPicker(null); }}
                                            style={{ padding: '8px', cursor: 'pointer', borderBottom: '1px solid var(--border-light)', fontSize: '12px' }}
                                            onMouseEnter={(e) => e.currentTarget.style.background = 'var(--hover-bg)'}
                                            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                        >
                                            <div style={{ fontWeight: 'bold' }}>{name}</div>
                                            <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '2px' }}>{desc?.substring(0, 100)}{desc?.length > 100 ? '...' : ''}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Level-Up Moves */}
                    <div className="form-group">
                        <label>Level-Up Moveset</label>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                            Moves available in this species' level-up moveset. Set the level at which each move is learned (Lv.0 or Lv.1 = known at capture).
                        </div>

                        {/* Selected moves */}
                        <div style={{ marginBottom: '10px' }}>
                            {species.levelUpMoves.length > 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    {species.levelUpMoves.map((moveEntry, idx) => {
                                        const moveData = GAME_DATA.moves?.[moveEntry.move];
                                        return (
                                            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 10px', background: 'var(--bg-secondary, #f5f5f5)', borderRadius: '4px' }}>
                                                <span style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--text-secondary)', minWidth: '35px' }}>Lv.{moveEntry.level}</span>
                                                <span style={{ fontWeight: 'bold', fontSize: '12px', flex: 1 }}>{moveEntry.move}</span>
                                                {moveData && <span style={{ padding: '2px 6px', background: getTypeColor(moveData.type), color: 'white', borderRadius: '8px', fontSize: '9px', fontWeight: 'bold' }}>{moveData.type}</span>}
                                                <button onClick={() => removeLevelUpMove(idx)} style={{ background: '#f44336', color: 'white', border: 'none', borderRadius: '4px', padding: '2px 6px', cursor: 'pointer', fontSize: '11px' }} aria-label={`Remove ${moveEntry.move}`}>×</button>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <EmptyState compact icon="⚔️" title="No moves added yet" />
                            )}
                        </div>

                        {/* Add move button */}
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
                            <span style={{ fontSize: '11px' }}>Lv.</span>
                            <input aria-label="Move level" type="number" min="0" max="100" value={pendingMoveLevel} onChange={(e) => setPendingMoveLevel(parseInt(e.target.value, 10) || 1)} style={{ width: '50px', padding: '6px', borderRadius: '4px', border: '1px solid var(--border-medium)', textAlign: 'center', fontSize: '12px' }} />
                            <button onClick={() => { setShowMovePicker(!showMovePicker); setMoveFilter({ search: '', type: '', category: '' }); }} style={{ padding: '6px 12px', background: showMovePicker ? '#f44336' : '#5a67d8', color: 'white', border: 'none', borderRadius: '4px', fontSize: '11px', cursor: 'pointer' }}>
                                {showMovePicker ? 'Close Move Picker' : '+ Add Move'}
                            </button>
                        </div>

                        {/* Move picker */}
                        {showMovePicker && (
                            <div style={{ padding: '10px', background: 'var(--bg-secondary, #f5f5f5)', borderRadius: '8px' }}>
                                {/* Filters */}
                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                                    <input
                                        type="text"
                                        placeholder="Search moves..."
                                        value={moveFilter.search}
                                        onChange={(e) => setMoveFilter(prev => ({ ...prev, search: e.target.value }))}
                                        style={{ flex: 1, minWidth: '150px', padding: '8px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '12px' }}
                                    />
                                    <select aria-label="Filter moves by type" value={moveFilter.type} onChange={(e) => setMoveFilter(prev => ({ ...prev, type: e.target.value }))} style={{ padding: '8px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '12px', background: moveFilter.type ? getTypeColor(moveFilter.type) : 'var(--input-bg)', color: moveFilter.type ? 'white' : 'var(--text-primary)' }}>
                                        <option value="">All Types</option>
                                        {POKEMON_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                                    </select>
                                    <select aria-label="Filter moves by category" value={moveFilter.category} onChange={(e) => setMoveFilter(prev => ({ ...prev, category: e.target.value }))} style={{ padding: '8px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '12px' }}>
                                        <option value="">All Categories</option>
                                        <option value="Physical">Physical</option>
                                        <option value="Special">Special</option>
                                        <option value="Status">Status</option>
                                        <option value="Style">Style</option>
                                    </select>
                                    {(moveFilter.search || moveFilter.type || moveFilter.category) && (
                                        <button onClick={() => setMoveFilter({ search: '', type: '', category: '' })} style={{ padding: '8px 12px', background: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', fontSize: '11px', cursor: 'pointer' }}>Clear</button>
                                    )}
                                </div>

                                {/* Quick type buttons */}
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px', marginBottom: '8px' }}>
                                    {POKEMON_TYPES.map(type => (
                                        <button
                                            key={type}
                                            onClick={() => setMoveFilter(prev => ({ ...prev, type: prev.type === type ? '' : type }))}
                                            style={{ padding: '2px 6px', borderRadius: '3px', border: moveFilter.type === type ? '2px solid var(--text-primary)' : '1px solid transparent', background: getTypeColor(type), color: 'white', cursor: 'pointer', fontSize: '9px', fontWeight: 'bold', opacity: moveFilter.type && moveFilter.type !== type ? 0.5 : 1 }}
                                        >
                                            {type}
                                        </button>
                                    ))}
                                </div>

                                <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                                    Showing {Math.min(filteredMoves.length, 100)} of {filteredMoves.length} matches ({totalMoves} total)
                                </div>

                                {/* Move list */}
                                <div style={{ maxHeight: '250px', overflowY: 'auto' }}>
                                    {filteredMoves.slice(0, 100).map(([name, data]) => (
                                        <div
                                            key={name}
                                            onClick={() => { addLevelUpMove(name); }}
                                            style={{ padding: '8px', cursor: 'pointer', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                                            onMouseEnter={(e) => e.currentTarget.style.background = 'var(--hover-bg)'}
                                            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                        >
                                            <div>
                                                <span style={{ fontWeight: 'bold', fontSize: '12px' }}>{name}</span>
                                                <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>{data.damage || 'Status'} | {data.frequency}</div>
                                            </div>
                                            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                                                <span style={{ padding: '2px 6px', background: getTypeColor(data.type), color: 'white', borderRadius: '4px', fontSize: '9px', fontWeight: 'bold' }}>{data.type}</span>
                                                <MoveCategoryIcon category={data.category} label />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Capabilities */}
                    <div className="form-group">
                        <label>Capabilities</label>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                            PTA3 capabilities this species has (e.g. Swimmer, Gilled, Flight). Sourced from the Pokédex entry.
                        </div>
                        <div style={{ padding: '12px', background: 'var(--bg-secondary, #f5f5f5)', borderRadius: '8px' }}>
                            {/* Current capability chips */}
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px', minHeight: '28px' }}>
                                {(Array.isArray(species.skills) ? species.skills : []).map((cap, i) => (
                                    <span key={i} style={{
                                        display: 'inline-flex', alignItems: 'center', gap: '4px',
                                        padding: '3px 8px', borderRadius: '12px',
                                        background: 'var(--accent-primary, #4caf50)', color: 'white',
                                        fontSize: '11px', fontWeight: 'bold'
                                    }}>
                                        {cap}
                                        <button
                                            onClick={() => removeCapability(i)}
                                            style={{
                                                background: 'none', border: 'none', cursor: 'pointer',
                                                color: 'white', fontSize: '13px', lineHeight: 1,
                                                padding: '0 2px', opacity: 0.8
                                            }}
                                            title="Remove"
                                        >×</button>
                                    </span>
                                ))}
                                {(Array.isArray(species.skills) ? species.skills : []).length === 0 && (
                                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontStyle: 'italic' }}>No capabilities added yet.</span>
                                )}
                            </div>
                            {/* Known capabilities picker */}
                            <div style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
                                <input
                                    type="text"
                                    placeholder="Filter capabilities…"
                                    value={capabilitySearch}
                                    onChange={e => setCapabilitySearch(e.target.value)}
                                    style={{ flex: 1, padding: '5px 8px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '12px' }}
                                />
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '10px' }}>
                                {KNOWN_CAPABILITIES
                                    .filter(c => !capabilitySearch || c.toLowerCase().includes(capabilitySearch.toLowerCase()))
                                    .map(cap => {
                                        const currentSkills = Array.isArray(species.skills) ? species.skills : [];
                                        const already = currentSkills.includes(cap);
                                        return (
                                            <button
                                                key={cap}
                                                onClick={() => addCapability(cap)}
                                                disabled={already}
                                                style={{
                                                    padding: '2px 8px', borderRadius: '10px', fontSize: '11px',
                                                    border: '1px solid var(--border-medium)',
                                                    background: already ? 'var(--bg-secondary)' : 'var(--bg-primary)',
                                                    color: already ? 'var(--text-muted)' : 'var(--text-primary)',
                                                    cursor: already ? 'default' : 'pointer',
                                                    opacity: already ? 0.5 : 1
                                                }}
                                            >
                                                {cap}
                                            </button>
                                        );
                                    })
                                }
                            </div>
                            {/* Custom capability input */}
                            <div style={{ display: 'flex', gap: '6px' }}>
                                <input
                                    type="text"
                                    placeholder="Add custom capability…"
                                    value={customCapabilityInput}
                                    onChange={e => setCustomCapabilityInput(e.target.value)}
                                    onKeyDown={e => {
                                        if (e.key === 'Enter' && customCapabilityInput.trim()) {
                                            addCapability(customCapabilityInput);
                                            setCustomCapabilityInput('');
                                        }
                                    }}
                                    style={{ flex: 1, padding: '5px 8px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '12px' }}
                                />
                                <button
                                    onClick={() => { addCapability(customCapabilityInput); setCustomCapabilityInput(''); }}
                                    disabled={!customCapabilityInput.trim()}
                                    style={{
                                        padding: '5px 12px', borderRadius: '4px', fontSize: '12px',
                                        border: 'none', background: 'var(--accent-primary, #4caf50)',
                                        color: 'white', cursor: 'pointer'
                                    }}
                                >
                                    Add
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Evolution Chain */}
                    <div className="form-group">
                        <label>Evolution Chain</label>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                            Define how this species connects to other species. Link to other custom species or official Pokédex entries.
                        </div>

                        {/* Evolves From */}
                        <div style={{ marginBottom: '12px' }}>
                            <div style={{ fontSize: '11px', fontWeight: 'bold', marginBottom: '6px', color: '#9c27b0' }}>
                                Pre-Evolution (What it evolves from)
                            </div>
                            <div style={{ padding: '10px', background: 'var(--bg-secondary, #f5f5f5)', borderRadius: '8px' }}>
                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                                    <input aria-label="Evolves from species"
                                        type="text"
                                        placeholder="Species name (leave empty if none)"
                                        value={species.evolvesFrom?.species || ''}
                                        onChange={(e) => updateEvolvesFrom('species', e.target.value)}
                                        style={{ flex: 1, minWidth: '120px', padding: '6px 10px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '12px' }}
                                    />
                                    {species.evolvesFrom?.species && (
                                        <>
                                            <select aria-label="Evolves from: method"
                                                value={species.evolvesFrom?.method || 'level'}
                                                onChange={(e) => updateEvolvesFrom('method', e.target.value)}
                                                style={{ padding: '6px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '11px' }}
                                            >
                                                {EVOLUTION_METHODS.map(m => (
                                                    <option key={m.value} value={m.value}>{m.label}</option>
                                                ))}
                                            </select>
                                            {species.evolvesFrom?.method === 'stone' ? (
                                                <select aria-label="Evolves from: item"
                                                    value={species.evolvesFrom?.requirement || ''}
                                                    onChange={(e) => updateEvolvesFrom('requirement', e.target.value)}
                                                    style={{ padding: '6px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '11px', minWidth: '120px' }}
                                                >
                                                    <option value="">Select Stone...</option>
                                                    {EVOLUTION_STONES.map(stone => (
                                                        <option key={stone} value={stone}>{stone}</option>
                                                    ))}
                                                </select>
                                            ) : species.evolvesFrom?.method === 'level' ? (
                                                <input aria-label="Evolves from: level"
                                                    type="number"
                                                    min="1"
                                                    max="100"
                                                    placeholder="Level"
                                                    value={species.evolvesFrom?.requirement || ''}
                                                    onChange={(e) => updateEvolvesFrom('requirement', e.target.value)}
                                                    style={{ width: '70px', padding: '6px 10px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '12px', textAlign: 'center' }}
                                                />
                                            ) : (
                                                <input aria-label="Evolves from: requirement"
                                                    type="text"
                                                    placeholder={species.evolvesFrom?.method === 'trade' ? 'Item or Trade' : 'Requirement'}
                                                    value={species.evolvesFrom?.requirement || ''}
                                                    onChange={(e) => updateEvolvesFrom('requirement', e.target.value)}
                                                    style={{ width: '100px', padding: '6px 10px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '12px' }}
                                                />
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Evolves To */}
                        <div>
                            <div style={{ fontSize: '11px', fontWeight: 'bold', marginBottom: '6px', color: '#4caf50' }}>
                                Evolutions (What it evolves into)
                            </div>
                            <div style={{ padding: '10px', background: 'var(--bg-secondary, #f5f5f5)', borderRadius: '8px' }}>
                                {species.evolvesTo?.length > 0 ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '10px' }}>
                                        {species.evolvesTo.map((evo, idx) => (
                                            <div key={idx} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', padding: '8px', background: 'var(--bg-primary, white)', borderRadius: '4px' }}>
                                                <input aria-label="Evolves to species"
                                                    type="text"
                                                    placeholder="Evolution species"
                                                    value={evo.species}
                                                    onChange={(e) => updateEvolution(idx, 'species', e.target.value)}
                                                    style={{ flex: 1, minWidth: '100px', padding: '6px 10px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '12px' }}
                                                />
                                                <select aria-label="Evolves to: method"
                                                    value={evo.method}
                                                    onChange={(e) => updateEvolution(idx, 'method', e.target.value)}
                                                    style={{ padding: '6px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '11px' }}
                                                >
                                                    {EVOLUTION_METHODS.map(m => (
                                                        <option key={m.value} value={m.value}>{m.label}</option>
                                                    ))}
                                                </select>
                                                {evo.method === 'stone' ? (
                                                    <select aria-label="Evolves to: item"
                                                        value={evo.requirement}
                                                        onChange={(e) => updateEvolution(idx, 'requirement', e.target.value)}
                                                        style={{ padding: '6px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '11px', minWidth: '120px' }}
                                                    >
                                                        <option value="">Select Stone...</option>
                                                        {EVOLUTION_STONES.map(stone => (
                                                            <option key={stone} value={stone}>{stone}</option>
                                                        ))}
                                                    </select>
                                                ) : evo.method === 'level' ? (
                                                    <input aria-label="Evolves to: level"
                                                        type="number"
                                                        min="1"
                                                        max="100"
                                                        placeholder="Level"
                                                        value={evo.requirement}
                                                        onChange={(e) => updateEvolution(idx, 'requirement', e.target.value)}
                                                        style={{ width: '70px', padding: '6px 10px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '12px', textAlign: 'center' }}
                                                    />
                                                ) : (
                                                    <input aria-label="Evolves to: requirement"
                                                        type="text"
                                                        placeholder={evo.method === 'trade' ? 'Item or Trade' : 'Requirement'}
                                                        value={evo.requirement}
                                                        onChange={(e) => updateEvolution(idx, 'requirement', e.target.value)}
                                                        style={{ width: '100px', padding: '6px 10px', borderRadius: '4px', border: '1px solid var(--border-medium)', fontSize: '12px' }}
                                                    />
                                                )}
                                                <button
                                                    onClick={() => removeEvolution(idx)}
                                                    style={{ background: '#f44336', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 8px', cursor: 'pointer', fontSize: '12px' }}
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '10px', textAlign: 'center' }}>
                                        No evolutions defined (final form)
                                    </div>
                                )}
                                <button
                                    onClick={addEvolution}
                                    style={{ padding: '6px 12px', background: '#4caf50', color: 'white', border: 'none', borderRadius: '4px', fontSize: '11px', cursor: 'pointer' }}
                                >
                                    + Add Evolution
                                </button>
                            </div>
                        </div>
                        <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '8px' }}>
                            Methods: Level (enter level number), Stone (select from dropdown), Trade (item or just "Trade"), Happiness, Other/Special
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '20px' }}>
                        {editingIndex !== null && (
                            <button className="btn btn-secondary" onClick={() => { setSpecies({ ...DEFAULT_SPECIES }); setEditingIndex(null); }} style={{ marginRight: 'auto' }}>Cancel Edit</button>
                        )}
                        <button className="btn btn-secondary" onClick={handleClose}>Close</button>
                        <button className="btn btn-primary" disabled={!species.species.trim()} onClick={handleSaveSpecies}>
                            {editingIndex !== null ? 'Update Species' : 'Create Species'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CustomSpeciesModal;
