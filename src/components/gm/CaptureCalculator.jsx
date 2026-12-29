// ============================================================
// Capture Rate Calculator (GMG rules)
// ============================================================
// Players roll d100; success if roll < target number.
// Base rates by rarity × evolution stage, then modifiers.
// ============================================================

import React, { useState, useMemo } from 'react';
import { useHelp, useUI, useTrainerContext, usePokemonContext } from '../../contexts/index.js';
import { HELP_BTN_STYLE } from '../common/helpBtnStyle.js';
import { MAX_PARTY_SIZE } from '../../data/constants.js';
import toast from '../../utils/toast.js';

// Base capture rates: rarity → [stage1, stage2, stage3]
const BASE_RATES = {
    common:   [50, 35, 20],
    uncommon: [40, 25, 10],
    rare:     [30, 15, 0],
};

const RARITY_LABELS = { common: '⭘ Common', uncommon: '♦ Uncommon', rare: '⭐ Rare' };

// Pokéball modifiers (common balls; GM can adjust)
const POKEBALL_MODS = {
    'Poké Ball':    0,
    'Great Ball':  +10,
    'Ultra Ball':  +20,
    'Master Ball': +999,  // auto-capture
    'Quick Ball':  +15,
    'Dusk Ball':   +15,
    'Nest Ball':   +5,
    'Net Ball':    +5,
    'Repeat Ball': +10,
    'Timer Ball':  +10,
    'Luxury Ball':  0,
    'Premier Ball': 0,
    'Heal Ball':    0,
};

// GMG p.22 — HP modifiers (pick most applicable tier; only one applies)
const HP_MODS = [
    { label: 'At Max HP',             mod: -25 },
    { label: 'Damaged (above half)',   mod: -10 },
    { label: 'Below half Max HP',      mod:   0 },
    { label: 'Below 10 HP',           mod: +20 },
    { label: 'At 0 HP or lower',      mod: +75 },
];

const STATUS_MODS = [
    { label: 'None',                                     mod: 0  },
    { label: 'Burn / Confusion / Infatuation / Poison-Toxin', mod: +10 },
    { label: 'Freeze / Paralysis / Sleep',               mod: +15 },
];

// GMG p.22 — "Combat Initiation" table. The -25 applies when the WILD Pokémon is the
// one caught off guard ("ambushed and extra guarded" per the book's Lampent example),
// not when it ambushes the trainer — that's the opposite scenario.
const INITIATIVE_MODS = [
    { label: 'Wild Pokémon was ambushed (caught off guard)', mod: -25 },
    { label: 'Wild Pokémon initiated combat',                mod:   0 },
    { label: 'Trainer initiated combat (wild unaware)',      mod: +10 },
];

const CaptureCalculator = () => {
    const { showHelp } = useHelp();
    const [rarity, setRarity]       = useState('common');
    const [stage, setStage]         = useState(0);   // 0=first, 1=second, 2=third
    const [hpMod, setHpMod]         = useState(1);   // index into HP_MODS (damaged above half = common default)
    const [statusMod, setStatusMod] = useState(0);   // index
    const [initMod, setInitMod]     = useState(1);   // index (wild initiated = default)
    const [ball, setBall]           = useState('Poké Ball');
    const [roll, setRoll]           = useState(null);
    const [lastTarget, setLastTarget] = useState(null);
    const [rollCount, setRollCount] = useState(0); // replays the flash, even for the same number twice
    const [captured, setCaptured]   = useState(false);
    const { setActiveTab } = useUI();
    const { trainer, party } = useTrainerContext();
    const { addPokemon } = usePokemonContext();
    const partyFull = party.length >= MAX_PARTY_SIZE;

    // The calculator doesn't know the species, so this opens a blank card to fill in
    const addCaptured = (destination) => {
        addPokemon(destination);
        setActiveTab('pokemon');
    };

    const target = useMemo(() => {
        const base = BASE_RATES[rarity][stage];
        return base
            + HP_MODS[hpMod].mod
            + STATUS_MODS[statusMod].mod
            + INITIATIVE_MODS[initMod].mod
            + (POKEBALL_MODS[ball] ?? 0);
    }, [rarity, stage, hpMod, statusMod, initMod, ball]);

    const handleRoll = () => {
        if (ball === 'Master Ball') {
            setRoll(null);
            setLastTarget(null);
            setCaptured(true);
            toast.success('Master Ball — automatic capture!');
            return;
        }
        const r = Math.floor(Math.random() * 100) + 1;
        setRoll(r);
        setRollCount(n => n + 1);
        setLastTarget(target);
        setCaptured(r < target);
        if (r < target) {
            toast.success(`Rolled ${r} — captured! (needed < ${target})`);
        } else {
            toast.warning(`Rolled ${r} — escaped! (needed < ${target})`);
        }
    };

    const isMaster = ball === 'Master Ball';
    const succeeded = roll !== null && lastTarget !== null && roll < lastTarget;
    const clampedTarget = Math.max(0, Math.min(100, target));
    // The roll must be under the target, so a target of 60 succeeds on 1–59
    const chance = Math.max(0, Math.min(100, target - 1));

    return (
        <div className="section-card-purple">
            <h3 className="section-title-purple" aria-label="Capture Rate Calculator">
                🎯 Capture Rate Calculator
                <button
                    onClick={(e) => { e.stopPropagation(); showHelp('gm-capture'); }}
                    style={HELP_BTN_STYLE}
                    aria-label="Help: Capture Rate Calculator"
                    title="About the capture calculator"
                >?</button>
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '16px' }}>
                Roll d100 — capture succeeds if the roll is strictly <strong>less than</strong> the target number. Ties are failures.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '16px' }}>
                {/* Rarity */}
                <div>
                    <label style={{ fontSize: '12px', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Species Rarity</label>
                    <select aria-label="Species Rarity" value={rarity} onChange={e => setRarity(e.target.value)}
                        style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', color: 'var(--text-primary)' }}>
                        {Object.entries(RARITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '3px' }}>
                        Base: {BASE_RATES[rarity].map((r, i) => `Stage ${i+1}: ${r}`).join(' | ')}
                    </div>
                </div>

                {/* Evolution Stage */}
                <div>
                    <label style={{ fontSize: '12px', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Evolution Stage</label>
                    <div style={{ display: 'flex', gap: '6px' }}>
                        {['1st Stage', '2nd Stage', '3rd Stage'].map((lbl, i) => (
                            <button key={i} onClick={() => setStage(i)}
                                style={{ flex: 1, padding: '8px 4px', borderRadius: '6px', border: '1px solid var(--border-medium)', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold',
                                    background: stage === i ? 'var(--gradient-purple)' : 'var(--input-bg)',
                                    color: stage === i ? 'white' : 'var(--text-muted)' }}>
                                {lbl}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Pokéball */}
                <div>
                    <label style={{ fontSize: '12px', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Pokéball</label>
                    <select aria-label="Pokéball" value={ball} onChange={e => setBall(e.target.value)}
                        style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', color: 'var(--text-primary)' }}>
                        {Object.entries(POKEBALL_MODS).map(([k, v]) => (
                            <option key={k} value={k}>{k} ({v >= 999 ? 'auto' : v >= 0 ? `+${v}` : v})</option>
                        ))}
                    </select>
                </div>

                {/* HP% */}
                <div>
                    <label style={{ fontSize: '12px', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Current HP</label>
                    <select aria-label="Current HP" value={hpMod} onChange={e => setHpMod(Number(e.target.value))}
                        style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', color: 'var(--text-primary)' }}>
                        {HP_MODS.map((m, i) => <option key={i} value={i}>{m.label} ({m.mod >= 0 ? '+' : ''}{m.mod})</option>)}
                    </select>
                </div>

                {/* Status */}
                <div>
                    <label style={{ fontSize: '12px', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Status Condition</label>
                    <select aria-label="Status Condition" value={statusMod} onChange={e => setStatusMod(Number(e.target.value))}
                        style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', color: 'var(--text-primary)' }}>
                        {STATUS_MODS.map((m, i) => <option key={i} value={i}>{m.label} ({m.mod >= 0 ? '+' : ''}{m.mod})</option>)}
                    </select>
                </div>

                {/* Initiative */}
                <div>
                    <label style={{ fontSize: '12px', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Who Initiated?</label>
                    <select aria-label="Who Initiated?" value={initMod} onChange={e => setInitMod(Number(e.target.value))}
                        style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', color: 'var(--text-primary)' }}>
                        {INITIATIVE_MODS.map((m, i) => <option key={i} value={i}>{m.label} ({m.mod >= 0 ? '+' : ''}{m.mod})</option>)}
                    </select>
                </div>
            </div>

            {/* Result Display */}
            <div style={{ padding: '16px', borderRadius: '10px', background: isMaster ? '#1b5e2022' : 'var(--input-bg)', border: `2px solid ${isMaster ? '#4caf50' : '#667eea'}`, marginBottom: '14px', textAlign: 'center' }}>
                {isMaster ? (
                    <div style={{ fontSize: '22px', fontWeight: 'bold', color: '#4caf50' }}>Master Ball — Guaranteed Capture!</div>
                ) : (
                    <>
                        <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                            Target Number (roll strictly under this)
                        </div>
                        <div style={{ fontSize: '42px', fontWeight: 'bold', color: clampedTarget <= 0 ? '#f44336' : clampedTarget >= 80 ? '#4caf50' : '#667eea', lineHeight: 1 }}>
                            {clampedTarget <= 0 ? 'Impossible' : clampedTarget}
                        </div>
                        {target !== clampedTarget && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>(raw {target}, clamped to 0–100)</div>}
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                            {clampedTarget <= 0 ? 'Cannot be captured — try a different Poké Ball or better conditions.' : `${chance}% chance of capture`}
                        </div>

                        {/* HP progress bar */}
                        <div style={{ marginTop: '10px', position: 'relative', height: '8px', background: 'var(--border-light)', borderRadius: '4px' }}>
                            <div style={{ width: `${chance}%`, height: '100%', background: clampedTarget <= 20 ? '#f44336' : clampedTarget <= 50 ? '#ff9800' : '#4caf50', borderRadius: '4px', transition: 'width 0.3s' }} />
                            {roll !== null && (
                                <span key={rollCount} data-testid="roll-marker" title={`Rolled ${roll}`} className="roll-flash" style={{
                                    position: 'absolute', top: '-4px', bottom: '-4px', left: `calc(${roll - 0.5}% - 2px)`, width: '4px',
                                    borderRadius: '2px', background: 'var(--text-primary)', border: '1px solid var(--bg-primary)'
                                }} />
                            )}
                        </div>

                        {roll !== null && (
                            <div key={rollCount} className="roll-flash" style={{ marginTop: '10px', padding: '8px', borderRadius: '8px', background: succeeded ? 'var(--tone-green-bg)' : 'var(--tone-red-bg)', border: `1px solid ${succeeded ? '#4caf50' : '#f44336'}` }}>
                                <span style={{ fontSize: '20px', fontWeight: 'bold', color: succeeded ? 'var(--tone-green-text)' : 'var(--tone-red-text)' }}>
                                    {succeeded ? '✓ Captured!' : '✗ Escaped!'}
                                </span>
                                <span style={{ fontSize: '14px', color: 'var(--text-muted)', marginLeft: '10px' }}>
                                    Rolled {roll} (needed &lt; {lastTarget})
                                </span>
                            </div>
                        )}
                    </>
                )}
            </div>

            <button
                onClick={handleRoll}
                style={{ width: '100%', padding: '12px', background: 'var(--gradient-purple)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }}
            >
                🎲 Roll d100
            </button>

            {captured && (
                <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '13px' }}>
                    <span>Add the catch to {trainer.name || 'your trainer'}'s team:</span>
                    <button className="btn btn-secondary btn-sm" disabled={partyFull} onClick={() => addCaptured('party')}>
                        {partyFull ? 'Party is full' : 'Add to Party'}
                    </button>
                    <button className="btn btn-secondary btn-sm" onClick={() => addCaptured('reserve')}>
                        Add to Reserve
                    </button>
                </div>
            )}

            {/* Modifier breakdown — always visible */}
            <div style={{ marginTop: '12px', fontSize: '12px', padding: '10px', background: 'var(--input-bg)', borderRadius: '6px', border: '1px solid var(--border-light)' }}>
                <div style={{ fontWeight: 'bold', marginBottom: '6px', color: 'var(--text-secondary)' }}>Target breakdown (roll d100, succeed if roll &lt; target — ties fail)</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Base ({RARITY_LABELS[rarity]}, Stage {stage + 1})</span>
                        <strong>{BASE_RATES[rarity][stage]}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>HP ({HP_MODS[hpMod].label})</span>
                        <strong style={{ color: HP_MODS[hpMod].mod >= 0 ? '#4caf50' : '#f44336' }}>{HP_MODS[hpMod].mod >= 0 ? '+' : ''}{HP_MODS[hpMod].mod}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Status ({STATUS_MODS[statusMod].label})</span>
                        <strong style={{ color: STATUS_MODS[statusMod].mod >= 0 ? '#4caf50' : '#f44336' }}>{STATUS_MODS[statusMod].mod >= 0 ? '+' : ''}{STATUS_MODS[statusMod].mod}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Initiative ({INITIATIVE_MODS[initMod].label})</span>
                        <strong style={{ color: INITIATIVE_MODS[initMod].mod >= 0 ? '#4caf50' : '#f44336' }}>{INITIATIVE_MODS[initMod].mod >= 0 ? '+' : ''}{INITIATIVE_MODS[initMod].mod}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Poké Ball ({ball})</span>
                        <strong style={{ color: POKEBALL_MODS[ball] >= 999 ? '#f9a825' : POKEBALL_MODS[ball] >= 0 ? '#4caf50' : '#f44336' }}>{POKEBALL_MODS[ball] >= 999 ? 'auto' : POKEBALL_MODS[ball] >= 0 ? `+${POKEBALL_MODS[ball]}` : POKEBALL_MODS[ball]}</strong>
                    </div>
                    <div style={{ marginTop: '4px', paddingTop: '6px', borderTop: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                        <span>Target{clampedTarget <= 0 ? ' — Impossible!' : clampedTarget >= 100 ? ' — Guaranteed!' : ''}</span>
                        <span>{clampedTarget}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CaptureCalculator;
