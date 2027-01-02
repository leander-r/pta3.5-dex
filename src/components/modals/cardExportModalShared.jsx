// ============================================================
// Shared pieces of the exported cards
// ============================================================

import React from 'react';
import { GAME_DATA } from '../../data/configs.js';
import { SPECIAL_FORM_INFO } from '../../data/specialForms.js';

// ============================================================
// Shared Design Tokens & Helper Components
// ============================================================

export const CARD_TOKENS = {
    fontSm: '10px',
    fontMd: '12px',
    fontLg: '14px',
    fontXl: '18px',
    radiusSm: '6px',
    radiusMd: '10px',
    radiusLg: '16px',
    statColors: {
        HP: '#ef5350',
        ATK: '#ff7043',
        DEF: '#66bb6a',
        SATK: '#42a5f5',
        SDEF: '#ab47bc',
        SPD: '#26c6da'
    },
    categoryIcons: {
        Physical: '💥',
        Special: '✨',
        Status: '🔄'
    },
    frequencyMap: {
        'At-Will': 'AW',
        '3/day': '3/D',
        '1/day': '1/D'
    }
};

/** Horizontal colored bar showing stat magnitude */
export const StatBar = ({ label, value, maxStat, color, indicator }) => {
    const barPercent = Math.min((value / maxStat) * 100, 100);
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
            <span style={{
                fontSize: '10px',
                fontWeight: 700,
                width: '36px',
                textAlign: 'right',
                opacity: 0.95,
                flexShrink: 0
            }}>
                {label}
            </span>
            {indicator && (
                <span style={{
                    fontSize: '10px',
                    fontWeight: 800,
                    width: '14px',
                    textAlign: 'center',
                    color: indicator === '+' ? '#69f0ae' : '#ff8a80',
                    flexShrink: 0
                }}>
                    {indicator}
                </span>
            )}
            {!indicator && <span style={{ width: '14px', flexShrink: 0 }} />}
            <div style={{
                flex: 1,
                height: '10px',
                background: 'rgba(0,0,0,0.3)',
                borderRadius: '5px',
                overflow: 'hidden'
            }}>
                <div style={{
                    height: '100%',
                    width: `${barPercent}%`,
                    background: `linear-gradient(90deg, ${color}cc, ${color})`,
                    borderRadius: '5px',
                    boxShadow: `0 0 6px ${color}66`
                }} />
            </div>
            <span style={{
                fontSize: '11px',
                fontWeight: 800,
                width: '24px',
                textAlign: 'right',
                flexShrink: 0
            }}>
                {value}
            </span>
        </div>
    );
};

/** Gold border and glow around a shiny Pokémon's picture (box-shadow, as image export ignores filters) */
export const shinyFrame = (isShiny, borderWidth) => (isShiny
    ? { border: `${borderWidth} solid #ffd54a`, boxShadow: '0 0 20px 4px rgba(255,213,74,0.7), 0 6px 20px rgba(0,0,0,0.3)' }
    : null);

/** Broken pictures (e.g. custom species have no sprite) leave an empty frame, not a broken-image icon */
export const hideBrokenImage = (e) => { e.target.style.visibility = 'hidden'; };

/** Rounded pill badge for features/skills */
export const PillTag = ({ text, color }) => (
    <span style={{
        display: 'inline-block',
        background: color || 'rgba(255,255,255,0.15)',
        padding: '3px 10px',
        borderRadius: '20px',
        fontSize: '10px',
        fontWeight: 600,
        margin: '2px 3px',
        border: '1px solid rgba(255,255,255,0.2)',
        whiteSpace: 'nowrap',
        // Long free text (e.g. a custom feature name) must not run off the card
        maxWidth: '200px',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        verticalAlign: 'top'
    }}>
        {text}
    </span>
);

/** Uppercase label with decorative gradient line */
export const SectionHeader = ({ label, rightContent, color }) => (
    <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        marginBottom: '8px'
    }}>
        <span style={{
            fontSize: '11px',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '1.5px',
            opacity: 0.95,
            flexShrink: 0,
            color: color || 'inherit'
        }}>
            {label}
        </span>
        <div style={{
            flex: 1,
            height: '2px',
            background: `linear-gradient(90deg, ${color || 'rgba(255,255,255,0.4)'}, transparent)`,
            borderRadius: '1px'
        }} />
        {rightContent && (
            <span style={{
                fontSize: '10px',
                background: 'rgba(255,255,255,0.15)',
                padding: '2px 8px',
                borderRadius: '10px',
                fontWeight: 600,
                flexShrink: 0
            }}>
                {rightContent}
            </span>
        )}
    </div>
);

/** Returns '+' or '-' for nature buff/nerf on a given stat key */
export const getNatureIndicator = (nature, statKey) => {
    if (!nature || !GAME_DATA?.natures) return null;
    const natureData = GAME_DATA.natures[nature];
    if (!natureData) return null;
    if (natureData.buff === statKey) return '+';
    if (natureData.nerf === statKey) return '-';
    return null;
};

/** Shortens frequency strings: "At-Will" -> "AW", "Battle - 2" -> "B-2", etc. */
export const getFrequencyAbbr = (frequency) => {
    if (!frequency) return '';
    if (CARD_TOKENS.frequencyMap[frequency]) return CARD_TOKENS.frequencyMap[frequency];
    // Handle "Center" or other
    if (frequency.toLowerCase() === 'center') return 'CTR';
    return frequency.length > 4 ? frequency.substring(0, 3) : frequency;
};

/** Row of small pills for shiny / Tera type / special form (Alpha, Totem, Titan, Shadow, Purified) */
export const PokemonStatusBadges = ({ poke, compact }) => {
    const badges = [];
    if (poke.isShiny) badges.push({ key: 'shiny', text: compact ? '✨' : '✨ Shiny', bg: 'linear-gradient(135deg, #f9a825, #fdd835)', color: '#333' });
    if (poke.teraType) badges.push({ key: 'tera', text: compact ? '💠' : `💠 Tera: ${poke.teraType}`, bg: 'rgba(100,181,246,0.35)', color: '#fff' });
    if (poke.specialForm && SPECIAL_FORM_INFO[poke.specialForm]) {
        const sf = SPECIAL_FORM_INFO[poke.specialForm];
        badges.push({ key: 'form', text: compact ? sf.icon : `${sf.icon} ${sf.label}`, bg: sf.color, color: '#fff' });
    }
    if (badges.length === 0) return null;
    return (
        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
            {badges.map(b => (
                <span key={b.key} title={b.text} style={{
                    background: b.bg,
                    color: b.color,
                    fontSize: compact ? '11px' : '10px',
                    fontWeight: 700,
                    padding: compact ? '1px 5px' : '2px 8px',
                    borderRadius: '10px',
                    whiteSpace: 'nowrap',
                    border: '1px solid rgba(255,255,255,0.3)'
                }}>
                    {b.text}
                </span>
            ))}
        </div>
    );
};

/**
 * CardExportModal - Modal for exporting trainer/team/pokemon cards as images or text
 * Uses UIContext for modal state, TrainerContext for trainer, PokemonContext for pokemon, DataContext for export functions
 */
