// ============================================================
// Card Export — Pokemon Card
// ============================================================

import React from 'react';
import { getTypeColor } from '../../utils/typeUtils.js';
import { getPokemonDisplayImage } from '../../utils/pokemonSprite.js';
import { getActualStats, calculatePokemonHP, calculateSTAB, resolveMonsterDie } from '../../utils/dataUtils.js';
import { GAME_DATA } from '../../data/configs.js';
import { CARD_TOKENS, StatBar, SectionHeader, getNatureIndicator, getFrequencyAbbr, PokemonStatusBadges, shinyFrame, hideBrokenImage } from './cardExportModalShared.jsx';

const PokemonCard = ({ poke }) => {
    const actualStats = getActualStats(poke);
    const maxHP = calculatePokemonHP(poke);
    const currentHP = Math.max(0, maxHP - (poke.currentDamage || 0));
    const hpPercent = (currentHP / maxHP) * 100;
    const genderSymbol = poke.gender === 'male' ? '♂' : poke.gender === 'female' ? '♀' : poke.gender === 'genderless' ? '⚪' : '';
    const primaryType = poke.types[0] || 'Normal';
    const secondaryType = poke.types[1];
    const bgGradient = secondaryType
        ? `linear-gradient(145deg, ${getTypeColor(primaryType)} 0%, ${getTypeColor(secondaryType)} 100%)`
        : `linear-gradient(145deg, ${getTypeColor(primaryType)} 0%, ${getTypeColor(primaryType)}bb 100%)`;

    // Build nature display with buff/nerf
    const natureData = poke.nature && GAME_DATA?.natures ? GAME_DATA.natures[poke.nature] : null;
    const natureDisplay = poke.nature ? (
        <span>
            {poke.nature}
            {natureData && (
                <span style={{ fontSize: '11px' }}>
                    {' ('}
                    <span style={{ color: '#69f0ae', fontWeight: 700 }}>+{natureData.buff?.toUpperCase()}</span>
                    {' / '}
                    <span style={{ color: '#ff8a80', fontWeight: 700 }}>-{natureData.nerf?.toUpperCase()}</span>
                    {')'}
                </span>
            )}
        </span>
    ) : null;

    return (
        <div
            id="pokemonCardExport"
            style={{
                background: bgGradient,
                borderRadius: '20px',
                padding: '24px',
                color: 'white',
                fontFamily: 'system-ui, -apple-system, sans-serif',
                boxShadow: `0 12px 40px ${getTypeColor(primaryType)}66, 0 4px 12px rgba(0,0,0,0.2)`,
                position: 'relative',
                overflow: 'hidden',
                border: '3px solid rgba(255,255,255,0.3)'
            }}
        >
            {/* Pokeball watermark */}
            <div style={{
                position: 'absolute',
                top: '50%',
                right: '-70px',
                transform: 'translateY(-50%)',
                width: '220px',
                height: '220px',
                borderRadius: '50%',
                border: '12px solid rgba(255,255,255,0.08)',
                opacity: 0.5
            }}>
                <div style={{
                    position: 'absolute',
                    top: '50%',
                    left: 0,
                    right: 0,
                    height: '12px',
                    background: 'rgba(255,255,255,0.08)',
                    transform: 'translateY(-50%)'
                }} />
                <div style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    width: '50px',
                    height: '50px',
                    borderRadius: '50%',
                    border: '8px solid rgba(255,255,255,0.08)',
                    background: 'transparent'
                }} />
            </div>

            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px', position: 'relative', zIndex: 1 }}>
                {(() => {
                    const spriteUrl = getPokemonDisplayImage(poke);
                    return (
                        <div style={{
                            width: '100px',
                            height: '100px',
                            borderRadius: '16px',
                            background: 'rgba(255,255,255,0.2)',
                            border: '4px solid rgba(255,255,255,0.5)',
                            boxShadow: '0 6px 20px rgba(0,0,0,0.3)',
                            ...shinyFrame(poke.isShiny, '4px'),
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '44px',
                            flexShrink: 0,
                            overflow: 'hidden',
                            position: 'relative'
                        }}>
                            {spriteUrl
                                ? <img src={spriteUrl} alt={poke.species || poke.name} onError={hideBrokenImage} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                                : '?'
                            }
                        </div>
                    );
                })()}
                <div style={{ flex: 1 }}>
                    <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 800, textShadow: '0 3px 6px rgba(0,0,0,0.4)', color: 'white' }}>
                        {poke.name} <span style={{ opacity: 0.9 }}>{genderSymbol}</span>
                    </h2>
                    {poke.species && poke.species !== poke.name && (
                        <p style={{ margin: '2px 0', opacity: 0.85, fontSize: '13px', fontStyle: 'italic' }}>{poke.species}</p>
                    )}
                    <div style={{
                        display: 'inline-block',
                        background: 'rgba(0,0,0,0.3)',
                        padding: '4px 12px',
                        borderRadius: '20px',
                        marginTop: '6px',
                        fontSize: '12px',
                        fontWeight: 600
                    }}>
                        {natureDisplay || 'Hardy'}
                    </div>
                    <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
                        {poke.types.map(type => (
                            <span key={type} style={{
                                background: 'rgba(0,0,0,0.35)',
                                padding: '4px 12px',
                                borderRadius: '12px',
                                fontSize: '11px',
                                fontWeight: 'bold',
                                border: `2px solid ${getTypeColor(type)}`,
                                textShadow: '0 1px 3px rgba(0,0,0,0.4)'
                            }}>
                                {type}
                            </span>
                        ))}
                    </div>
                    <div style={{ marginTop: '8px' }}>
                        <PokemonStatusBadges poke={poke} />
                    </div>
                </div>
            </div>

            {/* HP Bar */}
            <div style={{
                background: 'rgba(0,0,0,0.25)',
                borderRadius: '10px',
                padding: '10px 14px',
                marginBottom: '14px',
                position: 'relative',
                zIndex: 1
            }}>
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px'
                }}>
                    <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '1px' }}>HP</span>
                    <span style={{ fontSize: '14px', fontWeight: 700 }}>{currentHP} / {maxHP}</span>
                </div>
                <div style={{
                    height: '12px',
                    background: 'rgba(0,0,0,0.4)',
                    borderRadius: '6px',
                    overflow: 'hidden'
                }}>
                    <div style={{
                        height: '100%',
                        width: `${hpPercent}%`,
                        background: hpPercent > 50
                            ? 'linear-gradient(90deg, #4caf50, #8bc34a)'
                            : hpPercent > 25
                                ? 'linear-gradient(90deg, #ff9800, #ffc107)'
                                : 'linear-gradient(90deg, #f44336, #e91e63)',
                        borderRadius: '6px',
                        boxShadow: '0 0 10px rgba(255,255,255,0.3)'
                    }} />
                </div>
            </div>

            {/* Abilities - Prominent glass panel */}
            {((poke.abilities && poke.abilities.length > 0) || poke.ability) && (
                <div style={{
                    background: 'rgba(0,0,0,0.2)',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    marginBottom: '14px',
                    position: 'relative',
                    zIndex: 1,
                    border: '1px solid rgba(255,255,255,0.1)'
                }}>
                    <SectionHeader label="Abilities" />
                    {poke.abilities && poke.abilities.length > 0
                        ? poke.abilities.map((ability, i) => (
                            <div key={i} style={{
                                fontSize: '12px',
                                fontWeight: 600,
                                padding: '4px 10px',
                                background: 'rgba(255,255,255,0.08)',
                                borderRadius: '8px',
                                marginBottom: i < poke.abilities.length - 1 ? '4px' : 0
                            }}>
                                {ability}
                            </div>
                        ))
                        : (
                            <div style={{
                                fontSize: '12px',
                                fontWeight: 600,
                                padding: '4px 10px',
                                background: 'rgba(255,255,255,0.08)',
                                borderRadius: '8px'
                            }}>
                                {poke.ability}
                            </div>
                        )
                    }
                </div>
            )}

            {/* Stats - Horizontal bar rows with nature indicators */}
            <div style={{
                background: 'rgba(0,0,0,0.2)',
                borderRadius: '14px',
                padding: '14px',
                marginBottom: '14px',
                position: 'relative',
                zIndex: 1,
                border: '1px solid rgba(255,255,255,0.1)'
            }}>
                <SectionHeader
                    label="Stats"
                    rightContent={`STAB: +${calculateSTAB()}`}
                />
                {[
                    { label: 'HP', key: 'hp', value: maxHP },
                    { label: 'ATK', key: 'atk', value: actualStats.atk },
                    { label: 'DEF', key: 'def', value: actualStats.def },
                    { label: 'SATK', key: 'satk', value: actualStats.satk },
                    { label: 'SDEF', key: 'sdef', value: actualStats.sdef },
                    { label: 'SPD', key: 'spd', value: actualStats.spd }
                ].map(stat => (
                    <StatBar
                        key={stat.label}
                        label={stat.label}
                        value={stat.value}
                        maxStat={30}
                        color={CARD_TOKENS.statColors[stat.label]}
                        indicator={getNatureIndicator(poke.nature, stat.key)}
                    />
                ))}
            </div>

            {/* Moves - Enhanced 2-column grid */}
            {poke.moves && poke.moves.length > 0 && (
                <div style={{ position: 'relative', zIndex: 1, marginBottom: '14px' }}>
                    <SectionHeader label="Moves" />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        {poke.moves.slice(0, 8).map((move, i) => {
                            const freqAbbr = getFrequencyAbbr(move.frequency);
                            const catIcon = CARD_TOKENS.categoryIcons[move.category] || '';
                            return (
                                <div key={i} style={{
                                    background: 'rgba(0,0,0,0.25)',
                                    borderRadius: '8px',
                                    padding: '8px 10px',
                                    borderLeft: `4px solid ${getTypeColor(move.type)}`,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '4px'
                                }}>
                                    {/* Top row: Name + frequency pill */}
                                    <div style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center'
                                    }}>
                                        <span style={{ fontSize: '12px', fontWeight: 700 }}>{move.name}</span>
                                        {freqAbbr && (
                                            <span style={{
                                                fontSize: '10px',
                                                fontWeight: 700,
                                                background: 'rgba(255,255,255,0.15)',
                                                padding: '1px 6px',
                                                borderRadius: '8px',
                                                flexShrink: 0
                                            }}>
                                                {freqAbbr}
                                            </span>
                                        )}
                                    </div>
                                    {/* Bottom row: Category + damage */}
                                    <div style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        fontSize: '10px',
                                        opacity: 0.85
                                    }}>
                                        {catIcon && <span style={{ fontSize: '10px' }}>{catIcon}</span>}
                                        <span style={{ fontWeight: 600 }}>{move.category || move.type}</span>
                                        {move.damage && (
                                            <span style={{
                                                marginLeft: 'auto',
                                                fontWeight: 700,
                                                background: 'rgba(255,255,255,0.1)',
                                                padding: '0 5px',
                                                borderRadius: '4px'
                                            }}>
                                                {resolveMonsterDie(move.damage, poke.monsterDie)}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Held Item - Gold-themed glass panel */}
            {poke.heldItem && (
                <div style={{
                    background: 'rgba(255,215,0,0.15)',
                    borderRadius: '10px',
                    padding: '10px 14px',
                    border: '1px solid rgba(255,215,0,0.35)',
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                }}>
                    <span style={{ fontSize: '16px' }}>💎</span>
                    <div>
                        <div style={{ fontSize: '10px', fontWeight: 600, opacity: 0.8, textTransform: 'uppercase', letterSpacing: '1px' }}>Held Item</div>
                        <div style={{ fontSize: '13px', fontWeight: 700 }}>{poke.heldItem}</div>
                    </div>
                </div>
            )}

            {/* Branding */}
            <div style={{
                textAlign: 'center',
                marginTop: '14px',
                fontSize: '10px',
                opacity: 0.5,
                letterSpacing: '2px',
                textTransform: 'uppercase',
                position: 'relative',
                zIndex: 1
            }}>
                PTA3.5 Dex • Pokémon Card
            </div>
        </div>
    );
};

export default PokemonCard;
