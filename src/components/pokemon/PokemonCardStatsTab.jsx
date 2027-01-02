// ============================================================
// Pokemon Card — Stats Tab
// ============================================================

import React, { useMemo } from 'react';
import { getActualStats, calculatePokemonHP, calculateSTAB } from '../../utils/dataUtils.js';
import { useGameData, useHelp } from '../../contexts/index.js';
import { HELP_BTN_STYLE } from '../common/helpBtnStyle.js';

const PokemonCardStatsTab = ({ pokemon, updatePokemon }) => {
    const { GAME_DATA } = useGameData();
    const { showHelp } = useHelp();

    const actualStats = useMemo(() => getActualStats(pokemon), [pokemon]);
    const maxHP = useMemo(() => calculatePokemonHP(pokemon), [pokemon]);
    const currentHP = Math.max(0, maxHP - (pokemon.currentDamage || 0));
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

    return (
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
                                {stat === 'hp' ? maxHP : actualStats[stat]}
                            </div>
                            {tempBoost > 0 && (
                                <span
                                    title="Temporary boost — click × to remove"
                                    style={{
                                        display: 'inline-flex', alignItems: 'center', gap: '3px',
                                        padding: '1px 5px', marginTop: '3px',
                                        background: '#4caf5033', color: 'var(--tone-green-text)',
                                        border: '1px solid #4caf5066',
                                        borderRadius: '10px', fontSize: '11px', fontWeight: 'bold'
                                    }}
                                >
                                    +{tempBoost}
                                    <button
                                        onClick={() => updatePokemon({ tempStatBoosts: { ...tempBoosts, [stat]: 0 } })}
                                        style={{
                                            background: 'none', border: 'none', cursor: 'pointer',
                                            color: 'var(--tone-green-text)', padding: '0 1px', fontSize: '11px', lineHeight: 1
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
                    <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--purple-text)' }}>STAB Bonus</div>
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
    );
};

export default PokemonCardStatsTab;
