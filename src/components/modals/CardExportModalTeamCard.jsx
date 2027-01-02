// ============================================================
// Card Export — Team Card
// ============================================================

import React from 'react';
import { getTypeColor } from '../../utils/typeUtils.js';
import { getPokemonDisplayImage } from '../../utils/pokemonSprite.js';
import { displayAvatar } from '../../utils/avatarUtils.js';
import { getActualStats, calculatePokemonHP } from '../../utils/dataUtils.js';
import { CARD_TOKENS, PokemonStatusBadges, shinyFrame, hideBrokenImage } from './cardExportModalShared.jsx';

const TeamCard = ({ trainer, party }) => (
    <div
        id="teamCardExport"
        style={{
            background: 'linear-gradient(160deg, #2d2d2d 0%, #1a1a1a 100%)',
            borderRadius: '20px',
            padding: '24px',
            color: 'white',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            boxShadow: '0 12px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.1)',
            position: 'relative',
            overflow: 'hidden',
            minWidth: '520px',
            border: '2px solid rgba(255,255,255,0.1)'
        }}
    >
        {/* Background gradient overlay */}
        <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '120px',
            background: 'linear-gradient(180deg, rgba(245, 166, 35, 0.15) 0%, transparent 100%)',
            pointerEvents: 'none'
        }} />

        {/* Decorative circles */}
        <div style={{
            position: 'absolute',
            top: '-60px',
            right: '-60px',
            width: '150px',
            height: '150px',
            borderRadius: '50%',
            border: '2px solid rgba(245, 166, 35, 0.2)',
            background: 'transparent'
        }} />
        <div style={{
            position: 'absolute',
            bottom: '-30px',
            left: '-30px',
            width: '100px',
            height: '100px',
            borderRadius: '50%',
            background: 'rgba(245, 166, 35, 0.05)'
        }} />

        {/* Header - Trainer Info */}
        <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            marginBottom: '18px',
            position: 'relative',
            zIndex: 1,
            background: 'linear-gradient(135deg, rgba(245, 166, 35, 0.2), rgba(232, 148, 28, 0.1))',
            borderRadius: '14px',
            padding: '14px',
            border: '1px solid rgba(245, 166, 35, 0.3)'
        }}>
            <div style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: displayAvatar(trainer.avatar) ? `url(${trainer.avatar}) center/cover` : 'linear-gradient(135deg, #f5a623 0%, #e8941c 100%)',
                border: '3px solid rgba(245, 166, 35, 0.6)',
                boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '26px',
                flexShrink: 0
            }}>
                {!displayAvatar(trainer.avatar) && '👤'}
            </div>
            <div style={{ flex: 1 }}>
                <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 700, textShadow: '0 2px 4px rgba(0,0,0,0.4)', color: 'white' }}>
                    {trainer.name || 'Unnamed Trainer'}
                    <span style={{ marginLeft: '8px', fontSize: '18px', opacity: 0.8 }}>
                        {trainer.gender === 'male' ? '♂' : trainer.gender === 'female' ? '♀' : ''}
                    </span>
                </h2>
                <div style={{ display: 'inline-block', background: 'rgba(0,0,0,0.25)', padding: '4px 12px', borderRadius: '20px', marginTop: '6px', fontSize: '12px', fontWeight: 600 }}>
                    Level {trainer.level} • {(trainer.classes && trainer.classes.length > 0) ? trainer.classes.slice(0, 2).join(' / ') : 'Trainer'}
                </div>
            </div>
            <div style={{
                textAlign: 'right',
                fontSize: '11px',
                background: 'rgba(0,0,0,0.3)',
                padding: '8px 12px',
                borderRadius: '8px'
            }}>
                <div style={{ color: '#ffd700', fontWeight: 600 }}>₽{(trainer.money || 0).toLocaleString()}</div>
                <div style={{ opacity: 0.7, marginTop: '2px' }}>{trainer.badges?.length || 0} Badges</div>
            </div>
        </div>

        {/* Party Section Title */}
        <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '14px',
            position: 'relative',
            zIndex: 1
        }}>
            <span style={{
                fontSize: '13px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '2px',
                color: '#f5a623'
            }}>
                Active Party
            </span>
            <div style={{ flex: 1, height: '2px', background: 'linear-gradient(90deg, #f5a623, transparent)', borderRadius: '1px' }} />
            <span style={{
                fontSize: '12px',
                background: 'rgba(245, 166, 35, 0.2)',
                padding: '4px 10px',
                borderRadius: '10px',
                fontWeight: 600
            }}>{party.length}/6</span>
        </div>

        {/* Party Pokemon Grid - 2 columns */}
        <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: '12px',
            position: 'relative',
            zIndex: 1
        }}>
            {party.length > 0 ? party.map((poke, idx) => (
                <TeamPokemonSlot key={poke.id} poke={poke} idx={idx} />
            )) : (
                Array(6).fill(null).map((_, idx) => (
                    <EmptySlot key={idx} />
                ))
            )}
            {/* Fill remaining slots if party < 6 */}
            {party.length > 0 && party.length < 6 && Array(6 - party.length).fill(null).map((_, idx) => (
                <EmptySlot key={`empty-${idx}`} />
            ))}
        </div>

        {/* Footer */}
        <div style={{
            marginTop: '18px',
            paddingTop: '12px',
            borderTop: '1px solid rgba(255,255,255,0.1)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '10px',
            position: 'relative',
            zIndex: 1
        }}>
            <span style={{ color: '#f5a623', fontWeight: 600, letterSpacing: '1px' }}>PTA DEX</span>
            <span style={{ opacity: 0.5 }}>{new Date().toLocaleDateString()}</span>
        </div>
    </div>
);

// ============================================================
// Team Pokemon Slot Sub-component (horizontal layout)
// ============================================================
const TeamPokemonSlot = ({ poke, idx }) => {
    const pokeStats = getActualStats(poke);
    const maxHP = calculatePokemonHP(poke);
    const currentHP = Math.max(0, maxHP - (poke.currentDamage || 0));
    const hpPercent = (currentHP / maxHP) * 100;
    const primaryType = poke.types?.[0] || 'Normal';
    const secondaryType = poke.types?.[1];
    const genderIcon = poke.gender === 'male' ? '♂' : poke.gender === 'female' ? '♀' : '';
    const bgGradient = secondaryType
        ? `linear-gradient(145deg, ${getTypeColor(primaryType)}cc, ${getTypeColor(secondaryType)}cc)`
        : `linear-gradient(145deg, ${getTypeColor(primaryType)}cc, ${getTypeColor(primaryType)}66)`;

    // Get primary ability
    const abilityText = poke.abilities && poke.abilities.length > 0
        ? poke.abilities[0]
        : poke.ability || '';

    return (
        <div style={{
            background: bgGradient,
            borderRadius: '12px',
            padding: '12px',
            border: '2px solid rgba(255,255,255,0.25)',
            position: 'relative',
            boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
            display: 'flex',
            gap: '12px',
            alignItems: 'flex-start'
        }}>
            {/* Slot number */}
            <div style={{
                position: 'absolute',
                top: '-8px',
                left: '-8px',
                width: '24px',
                height: '24px',
                background: 'linear-gradient(135deg, #f5a623, #e8941c)',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '12px',
                fontWeight: 'bold',
                border: '2px solid #1a1a1a',
                boxShadow: '0 2px 6px rgba(0,0,0,0.3)'
            }}>
                {idx + 1}
            </div>

            {/* Left: Avatar */}
            <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                {(() => {
                    const img = getPokemonDisplayImage(poke);
                    return img
                        ? <img src={img} alt={poke.name} onError={hideBrokenImage} style={{ width: '56px', height: '56px', borderRadius: '10px', objectFit: 'cover', border: '2px solid rgba(255,255,255,0.4)', boxShadow: '0 3px 10px rgba(0,0,0,0.3)', ...shinyFrame(poke.isShiny, '2px') }} />
                        : <div style={{ width: '56px', height: '56px', borderRadius: '10px', background: 'rgba(255,255,255,0.2)', border: '2px solid rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '28px' }}>🎴</div>;
                })()}
                {/* Types under avatar */}
                <div style={{ display: 'flex', gap: '3px' }}>
                    {poke.types?.map(type => (
                        <span key={type} style={{
                            padding: '1px 6px',
                            borderRadius: '8px',
                            fontSize: '10px',
                            fontWeight: 'bold',
                            background: 'rgba(0,0,0,0.35)',
                            border: `1px solid ${getTypeColor(type)}`,
                            textShadow: '0 1px 2px rgba(0,0,0,0.4)'
                        }}>
                            {type}
                        </span>
                    ))}
                </div>
                <PokemonStatusBadges poke={poke} compact />
            </div>

            {/* Right: Info */}
            <div style={{ flex: 1, minWidth: 0 }}>
                {/* Name and level */}
                <div style={{
                    fontSize: '13px',
                    fontWeight: 700,
                    marginBottom: '2px',
                    textShadow: '0 2px 4px rgba(0,0,0,0.4)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                }}>
                    {poke.name || poke.species || 'Unknown'} {genderIcon}
                    <span style={{
                        fontSize: '11px',
                        opacity: 0.9,
                        background: 'rgba(0,0,0,0.2)',
                        padding: '1px 6px',
                        borderRadius: '8px',
                        marginLeft: '6px',
                        fontWeight: 600
                    }}>
                        {poke.nature || 'Hardy'}
                    </span>
                </div>

                {/* Ability */}
                {abilityText && (
                    <div style={{
                        fontSize: '10px',
                        opacity: 0.85,
                        marginBottom: '4px',
                        fontStyle: 'italic'
                    }}>
                        {abilityText}
                    </div>
                )}

                {/* HP Bar */}
                <div style={{ marginBottom: '6px' }}>
                    <div style={{
                        fontSize: '11px',
                        marginBottom: '3px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                    }}>
                        <span style={{ opacity: 0.8, fontWeight: 600, fontSize: '10px' }}>HP</span>
                        <span style={{ fontWeight: 700, fontSize: '11px' }}>{currentHP}/{maxHP}</span>
                    </div>
                    <div style={{
                        height: '8px',
                        background: 'rgba(0,0,0,0.4)',
                        borderRadius: '4px',
                        overflow: 'hidden'
                    }}>
                        <div style={{
                            height: '100%',
                            width: `${hpPercent}%`,
                            background: hpPercent > 50 ? 'linear-gradient(90deg, #4caf50, #8bc34a)' :
                                hpPercent > 25 ? 'linear-gradient(90deg, #ff9800, #ffc107)' : 'linear-gradient(90deg, #f44336, #e91e63)',
                            borderRadius: '4px',
                            boxShadow: '0 0 6px rgba(255,255,255,0.3)'
                        }} />
                    </div>
                </div>

                {/* Stats - Compact inline colored labels */}
                <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '3px'
                }}>
                    {[
                        { label: 'HP', value: maxHP, color: CARD_TOKENS.statColors.HP },
                        { label: 'ATK', value: pokeStats.atk, color: CARD_TOKENS.statColors.ATK },
                        { label: 'DEF', value: pokeStats.def, color: CARD_TOKENS.statColors.DEF },
                        { label: 'SAT', value: pokeStats.satk, color: CARD_TOKENS.statColors.SATK },
                        { label: 'SDF', value: pokeStats.sdef, color: CARD_TOKENS.statColors.SDEF },
                        { label: 'SPD', value: pokeStats.spd, color: CARD_TOKENS.statColors.SPD }
                    ].map(stat => (
                        <span key={stat.label} style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            background: `${stat.color}99`,
                            padding: '1px 5px',
                            borderRadius: '4px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '2px'
                        }}>
                            <span style={{ fontSize: '10px', opacity: 0.85, fontWeight: 600 }}>{stat.label}</span>
                            {stat.value}
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
};

// ============================================================
// Empty Slot Sub-component
// ============================================================
const EmptySlot = () => (
    <div style={{
        background: 'rgba(255,255,255,0.03)',
        borderRadius: '12px',
        padding: '20px',
        border: '2px dashed rgba(255,255,255,0.15)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '80px',
        flexDirection: 'column',
        gap: '8px'
    }}>
        <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '50%',
            border: '2px dashed rgba(255,255,255,0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '16px',
            opacity: 0.3
        }}>
            +
        </div>
        <span style={{ opacity: 0.25, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px' }}>Empty Slot</span>
    </div>
);

export default TeamCard;
