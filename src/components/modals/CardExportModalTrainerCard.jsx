// ============================================================
// Card Export — Trainer Card
// ============================================================

import React from 'react';
import { displayAvatar } from '../../utils/avatarUtils.js';
import { CARD_TOKENS, StatBar, PillTag, SectionHeader } from './cardExportModalShared.jsx';

const TrainerCard = ({ trainer, pokemon }) => (
    <div
        id="trainerCardExport"
        style={{
            background: 'linear-gradient(145deg, #f5a623 0%, #e8941c 50%, #d4820f 100%)',
            borderRadius: '20px',
            padding: '24px',
            color: 'white',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            boxShadow: '0 12px 40px rgba(245, 166, 35, 0.4), 0 4px 12px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.2)',
            position: 'relative',
            overflow: 'hidden',
            border: '3px solid rgba(255,255,255,0.3)'
        }}
    >
        {/* Decorative pokeball watermark - outer ring */}
        <div style={{
            position: 'absolute',
            top: '-60px',
            right: '-60px',
            width: '200px',
            height: '200px',
            borderRadius: '50%',
            border: '16px solid rgba(255,255,255,0.08)',
            background: 'transparent'
        }} />
        {/* Pokeball center band */}
        <div style={{
            position: 'absolute',
            top: '36px',
            right: '-60px',
            width: '200px',
            height: '10px',
            background: 'rgba(255,255,255,0.06)'
        }} />
        {/* Pokeball center dot */}
        <div style={{
            position: 'absolute',
            top: '26px',
            right: '26px',
            width: '30px',
            height: '30px',
            borderRadius: '50%',
            border: '4px solid rgba(255,255,255,0.1)',
            background: 'rgba(255,255,255,0.05)'
        }} />
        {/* Bottom-left decorative circle */}
        <div style={{
            position: 'absolute',
            bottom: '-50px',
            left: '-50px',
            width: '140px',
            height: '140px',
            background: 'rgba(255,255,255,0.06)',
            borderRadius: '50%'
        }} />

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '18px', position: 'relative', zIndex: 1 }}>
            <div style={{
                width: '88px',
                height: '88px',
                borderRadius: '50%',
                background: displayAvatar(trainer.avatar) ? `url(${trainer.avatar}) center/cover` : 'linear-gradient(135deg, #fff 0%, #f0f0f0 100%)',
                border: '4px solid rgba(255,255,255,0.6)',
                boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '36px',
                flexShrink: 0,
                color: '#f5a623'
            }}>
                {!displayAvatar(trainer.avatar) && '👤'}
            </div>
            <div style={{ flex: 1 }}>
                <h2 style={{ margin: 0, fontSize: '26px', fontWeight: 800, textShadow: '0 2px 8px rgba(0,0,0,0.3)', color: 'white' }}>
                    {trainer.name || 'Unnamed Trainer'}
                    <span style={{ marginLeft: '8px', fontSize: '22px', opacity: 0.9 }}>
                        {trainer.gender === 'male' ? '♂' : trainer.gender === 'female' ? '♀' : ''}
                    </span>
                </h2>
                <div style={{
                    display: 'inline-block',
                    background: 'rgba(0,0,0,0.25)',
                    padding: '4px 12px',
                    borderRadius: '20px',
                    marginTop: '6px',
                    fontSize: '13px',
                    fontWeight: 600
                }}>
                    Level {trainer.level} • {(trainer.classes && trainer.classes.length > 0) ? trainer.classes.slice(0, 2).join(' / ') : 'Trainer'} • {trainer.honors ?? 0} Honors
                </div>
            </div>
        </div>

        {/* Stats - Horizontal bar rows */}
        <div style={{
            background: 'rgba(0,0,0,0.2)',
            borderRadius: '16px',
            padding: '14px',
            marginBottom: '14px',
            border: '1px solid rgba(255,255,255,0.1)'
        }}>
            <SectionHeader
                label="Stats"
                rightContent={`Max HP: ${(trainer.maxHp ?? 20) + (trainer.hpRolls || []).reduce((s, v) => s + v, 0)}`}
            />
            {[
                { label: 'ATK', key: 'atk', value: trainer.stats.atk },
                { label: 'DEF', key: 'def', value: trainer.stats.def },
                { label: 'SATK', key: 'satk', value: trainer.stats.satk },
                { label: 'SDEF', key: 'sdef', value: trainer.stats.sdef },
                { label: 'SPD', key: 'spd', value: trainer.stats.spd }
            ].map(stat => (
                <StatBar
                    key={stat.label}
                    label={stat.label}
                    value={stat.value}
                    maxStat={20}
                    color={CARD_TOKENS.statColors[stat.label]}
                />
            ))}
        </div>

        {/* Features - Pill badges */}
        {(trainer.features || []).length > 0 && (
            <div style={{ marginBottom: '12px', position: 'relative', zIndex: 1 }}>
                <SectionHeader label="Features" />
                <div style={{
                    background: 'rgba(0,0,0,0.15)',
                    padding: '8px 8px 6px',
                    borderRadius: '10px',
                    display: 'flex',
                    flexWrap: 'wrap'
                }}>
                    {(trainer.features || []).map((f, i) => (
                        <PillTag key={i} text={typeof f === 'object' ? f.name : f} color="rgba(255,255,255,0.12)" />
                    ))}
                </div>
            </div>
        )}

        {/* Skills - Pill badges */}
        {(Array.isArray(trainer.skills) ? trainer.skills.length > 0 : Object.keys(trainer.skills || {}).length > 0) && (
            <div style={{ marginBottom: '12px', position: 'relative', zIndex: 1 }}>
                <SectionHeader label="Skills" />
                <div style={{
                    background: 'rgba(0,0,0,0.15)',
                    padding: '8px 8px 6px',
                    borderRadius: '10px',
                    display: 'flex',
                    flexWrap: 'wrap'
                }}>
                    {Array.isArray(trainer.skills)
                        ? trainer.skills.map((s, i) => (
                            <PillTag key={i} text={s} color="rgba(255,215,0,0.15)" />
                        ))
                        : Object.entries(trainer.skills || {})
                            .filter(([_, rank]) => rank > 0)
                            .map(([name, rank]) => (
                                <PillTag
                                    key={name}
                                    text={rank === 2 ? `${name} ★★` : name}
                                    color={rank === 2 ? 'rgba(255,215,0,0.25)' : 'rgba(255,215,0,0.15)'}
                                />
                            ))
                    }
                </div>
            </div>
        )}

        {/* Equipped Items - Pill badges */}
        {trainer.equippedItems?.length > 0 && (
            <div style={{ marginBottom: '12px', position: 'relative', zIndex: 1 }}>
                <SectionHeader label="Equipped" />
                <div style={{
                    background: 'rgba(0,0,0,0.15)',
                    padding: '8px 8px 6px',
                    borderRadius: '10px',
                    display: 'flex',
                    flexWrap: 'wrap'
                }}>
                    {trainer.equippedItems.map((item, i) => (
                        <PillTag key={i} text={`🎒 ${item}`} color="rgba(255,255,255,0.12)" />
                    ))}
                </div>
            </div>
        )}

        {/* Footer - Three mini-cards */}
        <div style={{
            display: 'flex',
            gap: '10px',
            marginTop: '14px',
            position: 'relative',
            zIndex: 1
        }}>
            {[
                { icon: '💰', label: 'Money', value: `₽${(trainer.money || 0).toLocaleString()}` },
                { icon: '🏅', label: 'Badges', value: trainer.badges?.length || 0 },
                { icon: '⚡', label: 'Pokémon', value: pokemon.length }
            ].map(item => (
                <div key={item.label} style={{
                    flex: 1,
                    background: 'rgba(0,0,0,0.2)',
                    borderRadius: '12px',
                    padding: '10px 8px',
                    textAlign: 'center',
                    border: '1px solid rgba(255,255,255,0.1)'
                }}>
                    <div style={{ fontSize: '16px', marginBottom: '2px' }}>{item.icon}</div>
                    <div style={{ fontSize: '10px', opacity: 0.8, fontWeight: 600, marginBottom: '2px' }}>{item.label}</div>
                    <div style={{ fontSize: '14px', fontWeight: 700 }}>{item.value}</div>
                </div>
            ))}
        </div>

        {/* Branding */}
        <div style={{
            textAlign: 'center',
            marginTop: '12px',
            fontSize: '10px',
            opacity: 0.6,
            letterSpacing: '2px',
            textTransform: 'uppercase',
            position: 'relative',
            zIndex: 1
        }}>
            PTA3 Dex • Trainer Card
        </div>
    </div>
);

export default TrainerCard;
