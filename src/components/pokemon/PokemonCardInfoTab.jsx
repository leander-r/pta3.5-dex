// ============================================================
// Pokemon Card — Info Tab
// ============================================================

import React, { useState, useMemo } from 'react';
import toast from '../../utils/toast.js';
import { exportSinglePokemon, copyPokemonToClipboard } from '../../utils/exportUtils.js';
import { displayAvatar, readAvatarFile } from '../../utils/avatarUtils.js';
import { getPokemonSprite, SHINY_FILTER, shinySparkleStyle } from '../../utils/pokemonSprite.js';
import { useGameData, usePokedex, usePokemonContext, useConfirmModal, useDetailModal } from '../../contexts/index.js';
import { MONSTER_DICE } from '../../data/constants.js';
import { getMonsterDie, needsRules35Update } from '../../utils/dataUtils.js';
import { SPECIAL_FORM_INFO } from '../../data/specialForms.js';
import { LOYALTY_INFO } from './loyaltyInfo.js';
import PokemonSpeciesPicker from './PokemonSpeciesPicker.jsx';

const PokemonCardInfoTab = ({ pokemon, updatePokemon, deletePokemon, isInParty, canMoveToParty, onMoveToParty, onMoveToReserve }) => {
    const { GAME_DATA } = useGameData();
    const { pokedex } = usePokedex();
    const { updateToRules } = usePokemonContext();
    const { showDetail } = useDetailModal();
    const { showConfirm } = useConfirmModal();
    // Held item selection state
    const [heldItemSearch, setHeldItemSearch] = useState('');
    const [showHeldItemDropdown, setShowHeldItemDropdown] = useState(false);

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

    return (
        <div>
            {needsRules35Update(pokemon, pokedex) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', padding: '10px 12px', marginBottom: '15px', borderRadius: '8px', border: '1px solid var(--border-medium)', background: 'var(--bg-section)', fontSize: '13px' }}>
                    <span style={{ flex: 1, minWidth: '180px' }}>This Pokémon still uses its PTA3 stats and moves.</span>
                    <button className="btn btn-secondary" onClick={() => updateToRules(pokemon.id)}>Update to PTA3.5</button>
                </div>
            )}

            <PokemonSpeciesPicker pokemon={pokemon} updatePokemon={updatePokemon} />

            {/* Nature / Gender / Tera Type */}
            <div className="detail-tile-grid" style={{ marginBottom: '15px' }}>
                <div className="detail-tile" style={{ borderTop: '3px solid #667eea', alignItems: 'stretch' }}>
                    <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Nature</label>
                    <select aria-label="Nature"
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
                    <select aria-label="Gender"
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
                    <select aria-label="Tera Type"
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
                <div className="detail-tile" style={{ borderTop: '3px solid #667eea', alignItems: 'stretch' }}>
                    <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Monster Die</label>
                    <select aria-label="Monster Die"
                        value={getMonsterDie(pokemon, pokedex) || ''}
                        onChange={(e) => updatePokemon({ monsterDie: e.target.value })}
                        disabled={needsRules35Update(pokemon, pokedex)}
                        style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #ddd' }}
                    >
                        {!getMonsterDie(pokemon, pokedex) && <option value="">Not set</option>}
                        {MONSTER_DICE.map(d => <option key={d} value={d}>{d}</option>)}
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
                                    style={{ padding: '10px 14px', cursor: 'pointer', fontSize: '13px', color: 'var(--purple-text)', fontWeight: 'bold' }}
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
                                style={{ padding: '10px 14px', cursor: 'pointer', fontSize: '13px', color: 'var(--purple-text)', fontWeight: 'bold' }}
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
                                            filter: pokemon.isShiny ? SHINY_FILTER : undefined,
                                        }}
                                    />
                                    {pokemon.isShiny && <span aria-hidden="true" style={{ ...shinySparkleStyle('-4px', '16px'), right: 'auto', left: '-4px' }}>✨</span>}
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
                                color: 'var(--text-muted)'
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
                                background: 'var(--gradient-purple)',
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
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>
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
    );
};

export default PokemonCardInfoTab;
