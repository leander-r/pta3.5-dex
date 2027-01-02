import React, { useState, useRef, useEffect } from 'react';
import { getTypeColor } from '../../utils/typeUtils.js';
import { copyToClipboard } from '../../utils/exportUtils.js';
import { useConfirmModal } from '../../contexts/index.js';

const RollHistory = ({ rollHistory, setRollHistory }) => {
    const { showConfirm } = useConfirmModal();
    const [showExportOptions, setShowExportOptions] = useState(false);
    const exportDropdownRef = useRef(null);

    const formatRollLog = () => {
        const date = new Date().toLocaleDateString();
        const lines = [`=== PTA Battle Log - ${date} ===`, ''];
        for (const roll of rollHistory) {
            const t = roll.timestamp ? new Date(roll.timestamp) : new Date();
            const hhmm = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
            if (roll.type === 'pokemon') {
                lines.push(`[${hhmm}] ${roll.pokemon || 'Pokémon'} used ${roll.move || 'Move'} (${roll.moveType || 'Normal'})`);
                if (!roll.isStatus) {
                    const hit = roll.isHit ? 'HIT' : 'MISS';
                    const crit = roll.isCrit ? ' (CRIT!)' : '';
                    const acTarget = roll.moveAC != null ? `vs ${roll.moveAC}` : '(no target set)';
                    lines.push(`  Accuracy: ${roll.modifiedAccRoll ?? roll.accRoll ?? '?'} ${acTarget} → ${hit}${crit}`);
                    if (roll.chipDamage) lines.push(`  Lethal chip damage: ${roll.chipDie} = ${roll.chipDamage}`);
                    if (roll.isHit && roll.dice) {
                        const db = roll.diceBonus ?? 0;
                        const notation = db ? `${roll.dice}+${db}` : roll.dice;
                        const parts = [`[${(roll.rolls || []).join(', ')}] = ${roll.diceTotal ?? 0}`];
                        if (db)               parts.push(`${db} (base)`);
                        if (roll.statBonus)   parts.push(`${roll.statBonus} (stat)`);
                        if (roll.stabBonus)   parts.push(`${roll.stabBonus} (STAB)`);
                        lines.push(`  Damage: ${notation}: ${parts.join(' + ')} = ${roll.total ?? 0}`);
                    }
                } else {
                    lines.push(roll.category === 'Style' ? '  Style used' : `  Status move — ${roll.isHit ? 'HIT' : 'MISS'}`);
                }
            } else if (roll.type === 'trainer_skill') {
                lines.push(`[${hhmm}] ${roll.actorName || 'Trainer'}${roll.actorKind === 'npc' ? ' (NPC)' : ''} rolled ${roll.skill || 'Skill'} → ${roll.total ?? '?'} ([${(roll.rolls || []).join(', ')}])`);
            } else if (roll.type === 'pokemon_skill') {
                lines.push(`[${hhmm}] ${roll.pokemon} rolled ${roll.skill} → ${roll.total ?? '?'} ([${(roll.rolls || []).join(', ')}])`);
            } else if (roll.type === 'trainer_attack') {
                const hit = roll.isHit ? 'HIT' : 'MISS';
                const crit = roll.isCrit ? ' (CRIT!)' : '';
                const acTarget = roll.moveAC != null ? `vs DEF ${roll.moveAC}` : '(no target set)';
                lines.push(`[${hhmm}] ${roll.actorName || 'Trainer'}${roll.actorKind === 'npc' ? ' (NPC)' : ''} used ${roll.moveName || 'Attack'} — Acc: ${roll.modifiedAccRoll} ${acTarget} → ${hit}${crit}`);
                if (roll.isHit) lines.push(`  Damage: [${(roll.rolls || []).join(', ')}] + ${roll.atkMod} (ATK) = ${roll.total}`);
            } else if (roll.type === 'custom') {
                lines.push(`[${hhmm}] Custom ${roll.dice || '?'} → [${(roll.rolls || []).join(', ')}] = ${roll.total ?? '?'}`);
            }
            lines.push('');
        }
        return lines.join('\n');
    };

    const handleCopyLog = async () => {
        await copyToClipboard(formatRollLog(), 'Battle log copied to clipboard!');
        setShowExportOptions(false);
    };

    const handleDownloadLog = () => {
        const blob = new Blob([formatRollLog()], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pta-battle-log-${new Date().toISOString().slice(0, 10)}.txt`;
        a.click();
        URL.revokeObjectURL(url);
        setShowExportOptions(false);
    };

    useEffect(() => {
        const handler = (e) => {
            if (exportDropdownRef.current && !exportDropdownRef.current.contains(e.target)) {
                setShowExportOptions(false);
            }
        };
        if (showExportOptions) document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [showExportOptions]);

    return (
        <div className="section-card-purple">
            <h3 className="section-title-purple" aria-label="Roll History">
                <span>📜</span> Roll History
                {rollHistory.length > 0 && (
                    <div style={{ marginLeft: 'auto', display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <div ref={exportDropdownRef} style={{ position: 'relative' }}>
                            <button
                                onClick={() => setShowExportOptions(v => !v)}
                                style={{ padding: '4px 8px', background: '#5a67d8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px' }}
                            >
                                Export Log
                            </button>
                            {showExportOptions && (
                                <div style={{ position: 'absolute', top: '100%', right: 0, marginTop: '4px', background: 'var(--card-bg, #fff)', border: '1px solid var(--border-medium)', borderRadius: '8px', boxShadow: '0 4px 20px rgba(0,0,0,0.15)', minWidth: '160px', zIndex: 100, overflow: 'hidden' }}>
                                    <button onClick={handleCopyLog} style={{ width: '100%', padding: '10px 14px', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }} className="pokemon-import-option">
                                        📋 Copy as text
                                    </button>
                                    <button onClick={handleDownloadLog} style={{ width: '100%', padding: '10px 14px', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }} className="pokemon-import-option">
                                        💾 Download .txt
                                    </button>
                                </div>
                            )}
                        </div>
                        <button
                            onClick={() => {
                                if (rollHistory.length > 3) {
                                    showConfirm({ title: 'Clear History', message: `Clear ${rollHistory.length} rolls from history?`, danger: true, confirmLabel: 'Clear', onConfirm: () => setRollHistory([]) });
                                } else {
                                    setRollHistory([]);
                                }
                            }}
                            style={{ padding: '4px 8px', background: '#f44336', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px' }}
                        >
                            Clear
                        </button>
                    </div>
                )}
            </h3>

            <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                {rollHistory.length === 0 ? (
                    <div className="empty-state" style={{ margin: '0' }}>
                        <span className="empty-state-icon">🎲</span>
                        <p className="empty-state-title">No rolls yet</p>
                        <p className="empty-state-description">
                            Select a Pokémon and move, then click "Roll Attack!" to make your first roll.
                        </p>
                    </div>
                ) : (
                    rollHistory.map((roll, idx) => (
                        <div
                            key={roll.timestamp ?? idx}
                            className={`roll-history-item ${roll.isCrit ? 'crit' : ''} ${Date.now() - roll.timestamp < 1000 ? 'roll-flash' : ''}`}
                            style={{
                                padding: '10px', marginBottom: '8px', borderRadius: '6px',
                                borderLeft: `4px solid ${
                                    roll.type === 'pokemon'         ? getTypeColor(roll.moveType || 'Normal') :
                                    roll.type === 'trainer_skill'   ? '#667eea' :
                                    roll.type === 'pokemon_skill'   ? '#26a69a' :
                                    roll.type === 'trainer_attack'  ? getTypeColor(roll.moveType || 'Normal') :
                                    roll.type === 'heal'            ? '#4caf50' : '#95a5a6'
                                }`
                            }}
                        >
                            {roll.actorKind === 'npc' && roll.actorName && (
                                <div style={{ marginBottom: '4px' }}>
                                    <span style={{ padding: '1px 7px', borderRadius: '8px', background: '#e6510022', color: 'var(--tone-orange-text)', fontSize: '10px', fontWeight: 'bold' }}>
                                        🎭 {roll.actorName}
                                    </span>
                                </div>
                            )}
                            {roll.type === 'pokemon' && (
                                <>
                                    <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>
                                        {roll.pokemon} - {roll.move}
                                        {roll.isCrit && <span style={{ marginLeft: '8px', color: 'var(--crit-text)', fontWeight: 'bold' }}>CRITICAL!</span>}
                                        {!roll.isHit && <span style={{ marginLeft: '8px', color: 'var(--danger-text)', fontWeight: 'bold' }}>MISS!</span>}
                                    </div>
                                    <div style={{ fontSize: '12px', padding: '4px 8px', background: roll.isHit ? (roll.isCrit ? 'var(--roll-crit-bg)' : 'var(--roll-hit-bg)') : 'var(--roll-miss-bg)', borderRadius: '4px', marginBottom: '4px', display: 'inline-block' }}>
                                        <span style={{ fontWeight: 'bold' }}>AC Roll: </span>
                                        <span style={{ fontWeight: 'bold', color: roll.isCrit ? 'var(--crit-text)' : (roll.isHit ? 'var(--tone-green-text)' : 'var(--tone-red-text)') }}>
                                            {roll.accRoll}
                                            {roll.accModifier !== 0 && (
                                                <span className="text-muted">{roll.accModifier > 0 ? '+' : ''}{roll.accModifier}={roll.modifiedAccRoll}</span>
                                            )}
                                        </span>
                                        <span style={{ color: 'var(--text-secondary)' }}>
                                            {roll.moveAC != null ? ` vs ${roll.moveAC}` : ' (no target set)'}
                                        </span>
                                        {roll.acWasOverridden && <span style={{ color: 'var(--purple-text)', marginLeft: '4px' }}>(DM)</span>}
                                        {roll.isCrit && <span style={{ color: 'var(--crit-text)', marginLeft: '4px' }}>(Natural {roll.accRoll}!)</span>}
                                    </div>
                                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                                        {roll.isStatus ? (
                                            <span style={{ color: roll.isHit ? 'var(--tone-green-text)' : 'var(--tone-red-text)' }}>
                                                {roll.category === 'Style' ? 'Style used' : `Status Move - ${roll.isHit ? 'Effect applies!' : 'No effect'}`}
                                            </span>
                                        ) : roll.isHit ? (
                                            <>
                                                <span style={{ fontWeight: 'bold', fontSize: '18px', color: 'var(--text-primary)' }}>{roll.total}</span>
                                                <span> damage | [{roll.rolls?.join(', ')}] = {roll.diceTotal}{(roll.diceBonus ?? 0) > 0 ? ` + ${roll.diceBonus} (base)` : ''}{roll.statBonus > 0 ? ` + ${roll.statBonus} (stat)` : ''}{roll.stabBonus > 0 ? ` + ${roll.stabBonus} (STAB)` : ''}</span>
                                            </>
                                        ) : (
                                            <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>{roll.chipDamage ? `Missed - ${roll.chipDamage} Lethal chip damage (${roll.chipDie})` : 'Attack missed - no damage'}</span>
                                        )}
                                    </div>
                                </>
                            )}
                            {roll.type === 'trainer_attack' && (
                                <>
                                    <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>
                                        {roll.moveName || 'Attack'}
                                        <span style={{ fontWeight: 'normal', color: 'var(--text-muted)', marginLeft: '6px' }}>({roll.moveType || 'Normal'})</span>
                                        {roll.weaponName && <span style={{ fontWeight: 'normal', color: 'var(--text-muted)', marginLeft: '6px' }}>· {roll.weaponName}</span>}
                                        {roll.isCrit && <span style={{ marginLeft: '8px', color: 'var(--crit-text)', fontWeight: 'bold' }}>CRITICAL!</span>}
                                        {!roll.isHit && <span style={{ marginLeft: '8px', color: 'var(--danger-text)', fontWeight: 'bold' }}>MISS!</span>}
                                    </div>
                                    <div style={{ fontSize: '12px', padding: '4px 8px', background: roll.isHit ? (roll.isCrit ? 'var(--roll-crit-bg)' : 'var(--roll-hit-bg)') : 'var(--roll-miss-bg)', borderRadius: '4px', marginBottom: '4px', display: 'inline-block' }}>
                                        <span style={{ fontWeight: 'bold' }}>Acc Roll: </span>
                                        <span style={{ fontWeight: 'bold', color: roll.isCrit ? 'var(--crit-text)' : (roll.isHit ? 'var(--tone-green-text)' : 'var(--tone-red-text)') }}>
                                            {roll.accRoll}
                                            {roll.accModifier !== 0 && <span className="text-muted">{roll.accModifier > 0 ? '+' : ''}{roll.accModifier}={roll.modifiedAccRoll}</span>}
                                        </span>
                                        <span style={{ color: 'var(--text-secondary)' }}>
                                            {roll.moveAC != null ? ` vs DEF ${roll.moveAC}` : ' (no target set)'}
                                        </span>
                                        {roll.isCrit && <span style={{ color: 'var(--crit-text)', marginLeft: '4px' }}>(Natural {roll.accRoll}!)</span>}
                                    </div>
                                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                                        {roll.isHit ? (
                                            <>
                                                <span style={{ fontWeight: 'bold', fontSize: '18px', color: 'var(--text-primary)' }}>{roll.total}</span>
                                                <span> damage | [{roll.rolls?.join(', ')}] = {roll.diceTotal}{roll.atkMod > 0 ? ` + ${roll.atkMod} (ATK)` : ''}</span>
                                            </>
                                        ) : (
                                            <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Attack missed — no damage</span>
                                        )}
                                    </div>
                                </>
                            )}
                            {roll.type === 'trainer_skill' && (
                                <>
                                    <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>{roll.skill} ({roll.skillStat})</div>
                                    <div style={{ fontSize: '12px' }}>
                                        <span style={{ fontWeight: 'bold', fontSize: '18px' }}>{roll.total}</span>
                                        <span> | 1d20 [{roll.rolls?.join(', ')}] +{roll.modifier} stat</span>
                                        {roll.hasSkill && roll.bonus > 0 && <span> +{roll.bonus} talent</span>}
                                    </div>
                                </>
                            )}
                            {roll.type === 'pokemon_skill' && (
                                <>
                                    <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>
                                        {roll.pokemon} — {roll.skill} ({roll.skillStat})
                                    </div>
                                    <div style={{ fontSize: '12px' }}>
                                        <span style={{ fontWeight: 'bold', fontSize: '18px' }}>{roll.total}</span>
                                        <span> | 1d20 [{roll.rolls?.join(', ')}] +{roll.modifier} {roll.skillStat}</span>
                                    </div>
                                </>
                            )}
                            {roll.type === 'custom' && (
                                <>
                                    <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>Custom: {roll.dice}</div>
                                    <div style={{ fontSize: '12px' }}>
                                        <span style={{ fontWeight: 'bold', fontSize: '18px' }}>{roll.total}</span>
                                        <span> | [{roll.rolls?.join(', ')}]</span>
                                        {roll.bonus > 0 && <span> +{roll.bonus}</span>}
                                    </div>
                                </>
                            )}
                            {roll.type === 'heal' && (
                                <>
                                    <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>🩹 {roll.pokemon} — {roll.item}</div>
                                    <div style={{ fontSize: '12px' }}>
                                        <span style={{ fontWeight: 'bold', fontSize: '18px', color: '#4caf50' }}>+{roll.amount} HP</span>
                                        {roll.rolls?.length > 0 && (
                                            <span style={{ color: 'var(--text-muted)', marginLeft: '6px' }}>
                                                {roll.formula}: [{roll.rolls.join(', ')}]{roll.bonus > 0 ? `+${roll.bonus}` : ''} = {roll.amount}
                                            </span>
                                        )}
                                        {roll.rolls?.length === 0 && roll.formula && (
                                            <span style={{ color: 'var(--text-muted)', marginLeft: '6px' }}>({roll.formula})</span>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default RollHistory;
