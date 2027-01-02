// ============================================================
// Trainer Stats Component (PTA3)
// ============================================================

import React, { useState } from 'react';
import { useHelp, useTrainerContext, usePokemonContext } from '../../contexts/index.js';
import { HELP_BTN_STYLE } from '../common/helpBtnStyle.js';
import { HP_MILESTONE_LEVELS } from '../../data/constants.js';
import { calculatePokemonHP } from '../../utils/dataUtils.js';
import toast from '../../utils/toast.js';

const STAT_CONFIG = [
    { key: 'atk',  label: 'ATK',  color: '#ff5722' },
    { key: 'def',  label: 'DEF',  color: '#2196f3' },
    { key: 'satk', label: 'SATK', color: '#9c27b0' },
    { key: 'sdef', label: 'SDEF', color: '#ff9800' },
    { key: 'spd',  label: 'SPD',  color: '#00bcd4' }
];

/**
 * TrainerStats - Trainer stats management (PTA3: 5 stats, 1–10 scale, flat HP)
 */
const TrainerStats = () => {
    const {
        trainer,
        updateTrainerStat,
        calculateModifier,
        calculateMaxHP,
        undoStatAllocation,
        canUndoStat,
        rollMilestoneHP,
        restAndRecover,
        setTrainer
    } = useTrainerContext();
    const { updatePokemon, party, reserve } = usePokemonContext();
    const { showHelp } = useHelp();
    const [collapsed, setCollapsed] = useState(true);

    const maxHp = calculateMaxHP();
    const hpRolls = trainer.hpRolls || [];
    const currentDamage = trainer.currentDamage || 0;
    const currentHp = Math.max(0, maxHp - currentDamage);

    // How many milestone rolls should be available at this level
    const milestonesReached = HP_MILESTONE_LEVELS.filter(l => l <= trainer.level).length;
    const rollsPending = milestonesReached - hpRolls.length;

    return (
        <div className="section-card-purple">
            <h3 className="section-title-purple" onClick={() => setCollapsed(c => !c)} style={{ cursor: 'pointer', userSelect: 'none' }} aria-label="Stats">
                <span>📊</span> Stats
                <button
                    onClick={(e) => { e.stopPropagation(); showHelp('stat-allocation'); }}
                    style={HELP_BTN_STYLE}
                    aria-label="Help: Trainer Stats"
                    title="About stat allocation"
                >?</button>
                <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <button
                        onClick={(e) => { e.stopPropagation(); toast.info('Creation points used during character creation (point-buy). Level points gained by leveling up.'); }}
                        style={{
                            fontSize: '12px',
                            fontWeight: (trainer.levelStatPoints || 0) > 0 ? 'bold' : 'normal',
                            color: (trainer.levelStatPoints || 0) > 0 ? '#e65100' : 'var(--text-muted)',
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            cursor: 'pointer',
                            fontFamily: 'inherit'
                        }}
                        title="Creation points used during character creation (point-buy). Level points gained by leveling up."
                    >
                        Creation: {trainer.statPoints ?? 0} | Level: {trainer.levelStatPoints || 0}
                        {(trainer.levelStatPoints || 0) > 0 && ' ⬆'}
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); setCollapsed(c => !c); }}
                        aria-label={collapsed ? 'Expand Stats' : 'Collapse Stats'}
                        aria-expanded={!collapsed}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px', color: 'inherit' }}
                    >
                        <span style={{ display: 'inline-block', transform: collapsed ? 'rotate(0deg)' : 'rotate(180deg)', transition: 'transform 0.2s', fontSize: '12px' }}>▼</span>
                    </button>
                </span>
            </h3>

            {!collapsed && (
                <>
                    {/* HP Panel */}
                    <div style={{
                        marginBottom: '10px',
                        padding: '8px 12px',
                        borderRadius: '7px',
                        background: 'linear-gradient(180deg, #e5393525 0%, transparent 70%)',
                        border: '1px solid #e5393555',
                        borderTop: '3px solid #e53935',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '8px'
                    }}>
                        <div style={{ flex: 1 }}>
                            <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#e53935', marginBottom: '2px' }}>
                                HP
                            </div>
                            <div style={{ fontSize: '18px', fontWeight: 'bold', color: currentHp <= maxHp * 0.25 ? '#e53935' : 'var(--text-primary)' }}>
                                {currentHp} / {maxHp}
                                <span style={{ fontSize: '12px', color: 'var(--text-muted)', marginLeft: '6px' }}>
                                    (20 base{hpRolls.length > 0 ? ` + ${hpRolls.join('+')} from rolls` : ''})
                                </span>
                            </div>
                            {/* Damage controls */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
                                <button
                                    onClick={() => setTrainer(prev => ({ ...prev, currentDamage: Math.min(maxHp, (prev.currentDamage || 0) + 1) }))}
                                    style={{ padding: '2px 8px', background: '#f4433622', border: '1px solid #f4433666', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', color: '#f44336', fontWeight: 'bold' }}
                                    title="Take 1 damage"
                                >−1 HP</button>
                                <button
                                    onClick={() => setTrainer(prev => ({ ...prev, currentDamage: Math.max(0, (prev.currentDamage || 0) - 1) }))}
                                    disabled={currentDamage === 0}
                                    style={{ padding: '2px 8px', background: '#4caf5022', border: '1px solid #4caf5066', borderRadius: '4px', cursor: currentDamage === 0 ? 'not-allowed' : 'pointer', fontSize: '12px', color: '#4caf50', fontWeight: 'bold', opacity: currentDamage === 0 ? 0.5 : 1 }}
                                    title="Heal 1 HP"
                                >+1 HP</button>
                                <button
                                    onClick={() => {
                                        const allPkmn = [...party, ...reserve].map(p => ({ pokemon: p, maxHp: calculatePokemonHP(p) }));
                                        restAndRecover(updatePokemon, allPkmn);
                                    }}
                                    style={{ padding: '2px 10px', background: 'var(--gradient-purple)', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                                    title="Rest: trainer recovers 1d6 HP, each Pokémon recovers 1/6 max HP, daily bonuses reset"
                                >🌙 Rest</button>
                                {currentDamage > 0 && (
                                    <button
                                        onClick={() => setTrainer(prev => ({ ...prev, currentDamage: 0 }))}
                                        style={{ padding: '2px 8px', background: 'none', border: '1px solid var(--border-medium)', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', color: 'var(--text-muted)' }}
                                        title="Full heal"
                                    >Full Heal</button>
                                )}
                            </div>
                        </div>
                        {rollsPending > 0 && (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px' }}>
                                <button
                                    onClick={rollMilestoneHP}
                                    style={{
                                        padding: '7px 14px',
                                        background: 'linear-gradient(135deg, #e53935, #b71c1c)',
                                        color: 'white',
                                        border: '2px solid #ff8a80',
                                        borderRadius: '6px',
                                        cursor: 'pointer',
                                        fontWeight: 'bold',
                                        fontSize: '13px',
                                        animation: 'hp-roll-pulse 1.4s ease-in-out infinite',
                                        boxShadow: '0 0 8px #e5393566'
                                    }}
                                    title={`Roll 1d4 HP bonus (${rollsPending} pending) — required before next level-up`}
                                >
                                    🎲 Roll HP Bonus (+1d4)
                                </button>
                                <span style={{ fontSize: '10px', color: '#e53935', fontWeight: 'bold', letterSpacing: '0.3px' }}>
                                    ⚠ Required to level up
                                </span>
                            </div>
                        )}
                        {milestonesReached > 0 && rollsPending === 0 && (
                            <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                All milestone rolls used
                            </span>
                        )}
                        {milestonesReached === 0 && (
                            <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                +1d4 HP at Lv 3, 7 & 11
                            </span>
                        )}
                    </div>

                    {/* 5 Stats Grid */}
                    <div className="trainer-stats-compact">
                        {STAT_CONFIG.map(stat => {
                            const val = trainer.stats[stat.key] ?? 3;
                            const mod = calculateModifier(val);
                            const btnStyle = (disabled) => ({
                                width: '28px', height: '28px',
                                border: `1.5px solid ${stat.color}99`,
                                borderRadius: '5px',
                                background: disabled ? 'transparent' : `${stat.color}22`,
                                color: disabled ? 'var(--text-muted)' : stat.color,
                                cursor: disabled ? 'not-allowed' : 'pointer',
                                fontWeight: 'bold', fontSize: '16px',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                flexShrink: 0, lineHeight: 1, padding: 0
                            });
                            return (
                                <div
                                    key={stat.key}
                                    style={{
                                        borderRadius: '7px',
                                        padding: '9px 6px',
                                        textAlign: 'center',
                                        border: `1px solid ${stat.color}55`,
                                        borderTop: `3px solid ${stat.color}`,
                                        background: `linear-gradient(180deg, ${stat.color}25 0%, transparent 70%)`
                                    }}
                                >
                                    <div style={{ fontSize: '12px', fontWeight: 'bold', color: stat.color, marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                        {stat.label}
                                    </div>
                                    {(() => {
                                        const atMin = val <= 1;
                                        const levelLocked = (trainer.levelStatAllocations || []).includes(stat.key) &&
                                            (trainer.levelStatPoints || 0) > 0;
                                        const atMax = val >= 10 || levelLocked;
                                        const decReason = atMin ? `${stat.label} is at minimum (1)` : null;
                                        const incReason = val >= 10 ? `${stat.label} is at maximum (10)`
                                            : levelLocked ? 'Already raised this level-up — choose a different stat'
                                            : null;
                                        return (
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                                <button
                                                    onClick={() => atMin ? toast.info(decReason) : updateTrainerStat(stat.key, val - 1)}
                                                    aria-disabled={atMin}
                                                    style={btnStyle(atMin)}
                                                    title={decReason || undefined}
                                                    aria-label={`Decrease ${stat.label}`}
                                                >−</button>
                                                <span style={{
                                                    minWidth: '28px', textAlign: 'center',
                                                    fontSize: '18px', fontWeight: 'bold',
                                                    color: 'var(--text-primary)', lineHeight: 1
                                                }}>{val}</span>
                                                <button
                                                    onClick={() => atMax ? toast.info(incReason) : updateTrainerStat(stat.key, val + 1)}
                                                    aria-disabled={atMax}
                                                    style={btnStyle(atMax)}
                                                    title={incReason || undefined}
                                                    aria-label={`Increase ${stat.label}`}
                                                >+</button>
                                            </div>
                                        );
                                    })()}
                                    <div style={{ fontSize: '12px', color: '#4caf50', fontWeight: 'bold', marginTop: '4px' }}>
                                        +{mod}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Level-up prompt */}
                    {(trainer.levelStatPoints || 0) > 0 && (
                        <div style={{ marginBottom: '8px', padding: '6px 10px', borderRadius: '6px', background: '#e6510015', border: '2px solid #e6510055', fontSize: '12px', color: 'var(--tone-orange-text)', fontWeight: '600' }}>
                            ⬆ Level-up: raise <strong>2 different</strong> stats by 1 each ({trainer.levelStatPoints} point{trainer.levelStatPoints !== 1 ? 's' : ''} remaining — each stat once per level).
                        </div>
                    )}

                    {/* Point-buy cost legend */}
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '6px', padding: '4px 8px', background: 'var(--bg-light, #f5f5f5)', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 'bold' }}>Creation total cost:</span>
                        <span title="1+2+3=6pts cumulative to reach stat 3">≤3: 1–3 pts</span>
                        <span style={{ opacity: 0.5 }}>|</span>
                        <span title="Cumulative cost to reach stat 4 is 6pts, stat 5 is 8pts, stat 6 is 11pts">4=6 · 5=8 · 6=11 pts</span>
                        <span style={{ opacity: 0.5 }}>·</span>
                        <span title="Level-up stat points: flat 1pt per +1, no cap table applies. Each level-up, 2 points, each to a different stat.">Level-up: 1pt per +1 (to 2 diff. stats)</span>
                        <span style={{ opacity: 0.5, marginLeft: 'auto' }}>Modifier = ⌊stat÷2⌋</span>
                    </div>

                    {/* Armor Bonuses (from equipped items) */}
                    {(() => {
                        const ARMOR_BONUSES = {
                            'Chainmail': 'DEF +1', 'Full Plate Armor': 'DEF +2',
                            'Heavy Full Plate': 'DEF +3', 'Nimble Spandex': 'SDEF +1',
                        };
                        const armorBonuses = (trainer.equippedItems || [])
                            .map(name => ({ name, bonus: ARMOR_BONUSES[name] }))
                            .filter(x => x.bonus);
                        if (armorBonuses.length === 0) return null;
                        return (
                            <div style={{ marginTop: '8px', padding: '6px 10px', borderRadius: '6px', background: '#1565c015', border: '1px solid #1565c040', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--tone-blue-text)', whiteSpace: 'nowrap' }}>🛡 Armor (incoming acc. rolls):</span>
                                {armorBonuses.map(({ name, bonus }) => (
                                    <span key={name} style={{
                                        padding: '2px 8px', borderRadius: '10px', fontSize: '12px', fontWeight: 'bold',
                                        background: '#1565c022', color: 'var(--tone-blue-text)', border: '1px solid #1565c055'
                                    }} title={name}>
                                        {bonus}
                                    </span>
                                ))}
                            </div>
                        );
                    })()}

                    {/* Defense Values + Undo */}
                    <div style={{ marginTop: '8px', display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <div className="evasion-box-phys" style={{ flex: 1, textAlign: 'center', padding: '5px 4px', borderRadius: '6px' }} title="Physical Defense value (raw DEF stat). Incoming physical attacks roll vs. this.">
                            <div style={{ fontSize: '12px', color: 'var(--tone-blue-text)' }}>DEF</div>
                            <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--tone-blue-text)' }}>{trainer.stats.def ?? 3}</div>
                        </div>
                        <div className="evasion-box-spec" style={{ flex: 1, textAlign: 'center', padding: '5px 4px', borderRadius: '6px' }} title="Special Defense value (raw SDEF stat). Incoming special attacks roll vs. this.">
                            <div style={{ fontSize: '12px', color: 'var(--tone-orange-text)' }}>SDEF</div>
                            <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--tone-orange-text)' }}>{trainer.stats.sdef ?? 3}</div>
                        </div>
                        <div className="evasion-box-spd" style={{ flex: 1, textAlign: 'center', padding: '5px 4px', borderRadius: '6px' }} title="Speed value (raw SPD stat). Used for Effect-type move evasion.">
                            <div style={{ fontSize: '12px', color: '#00838f' }}>SPD</div>
                            <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#00838f' }}>{trainer.stats.spd ?? 3}</div>
                        </div>
                        <button
                            onClick={undoStatAllocation}
                            disabled={!canUndoStat}
                            title="Undo last stat change"
                            style={{
                                padding: '4px 10px',
                                fontSize: '12px',
                                background: canUndoStat ? '#ff9800' : 'var(--bg-light, #f5f5f5)',
                                color: canUndoStat ? 'white' : 'var(--text-muted)',
                                border: canUndoStat ? 'none' : '1px solid var(--border-medium, #ddd)',
                                borderRadius: '4px',
                                cursor: canUndoStat ? 'pointer' : 'not-allowed',
                                fontWeight: 'bold',
                                flexShrink: 0
                            }}
                        >
                            ↩ Undo
                        </button>
                    </div>
                </>
            )}

            {collapsed && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                    <span style={{
                        padding: '3px 8px', borderRadius: '10px', fontSize: '12px', fontWeight: 'bold',
                        background: '#e5393515', color: '#e53935', border: '1px solid #e5393540'
                    }}>
                        HP {currentHp}/{maxHp}
                    </span>
                    {rollsPending > 0 && (
                        <span
                            onClick={() => setCollapsed(false)}
                            style={{
                                padding: '3px 8px', borderRadius: '10px', fontSize: '12px', fontWeight: 'bold',
                                background: '#e53935', color: 'white', border: '1px solid #e53935',
                                cursor: 'pointer', animation: 'hp-roll-pulse 1.4s ease-in-out infinite'
                            }}
                            title="HP roll required before next level-up — click to expand"
                        >
                            🎲 Roll HP!
                        </span>
                    )}
                    {(trainer.levelStatPoints || 0) > 0 && (
                        <span
                            onClick={() => setCollapsed(false)}
                            style={{
                                padding: '3px 8px', borderRadius: '10px', fontSize: '12px', fontWeight: 'bold',
                                background: '#e65100', color: 'white', border: '1px solid #e65100',
                                cursor: 'pointer', animation: 'hp-roll-pulse 1.4s ease-in-out infinite'
                            }}
                            title="Spend stat points before next level-up — click to expand"
                        >
                            ⬆ {trainer.levelStatPoints} stat pt{trainer.levelStatPoints !== 1 ? 's' : ''}!
                        </span>
                    )}
                    {STAT_CONFIG.map(stat => {
                        const mod = calculateModifier(trainer.stats[stat.key] ?? 3);
                        return (
                            <span key={stat.key} style={{
                                padding: '3px 8px', borderRadius: '10px', fontSize: '12px', fontWeight: 'bold',
                                background: `${stat.color}15`, color: stat.color, border: `1px solid ${stat.color}40`
                            }}>
                                {stat.label} {trainer.stats[stat.key] ?? 3}
                                <span style={{ opacity: 0.65, marginLeft: '2px' }}>(+{mod})</span>
                            </span>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default TrainerStats;
