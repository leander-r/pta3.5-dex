// ============================================================
// Detail Modal — Pokemon Skill Details
// ============================================================

import React from 'react';
import { InfoBox, DetailBadge } from './detailModalShared.jsx';

// Pokemon Skill Details Sub-component (species capabilities like Overland, Zapper, etc.)
const PokemonSkillDetails = ({ data, name }) => {
    const getTypeColor = (type) => {
        switch (type) {
            case 'speed': return '#2196f3';
            case 'basic': return '#9c27b0';
            case 'legendary': return '#ff9800';
            case 'canonical': return '#4caf50';
            case 'species-specific': return '#ff9800';
            default: return '#4caf50';
        }
    };

    const getTypeLabel = (type) => {
        switch (type) {
            case 'speed': return '🏃 Speed Skill';
            case 'basic': return '📊 Basic Skill';
            case 'legendary': return '⭐ Legendary Skill';
            case 'canonical': return '🐾 Pokemon Skill';
            case 'species-specific': return '⭐ Species Skill';
            default: return '✨ Capability';
        }
    };

    const getTagColor = (tag) => {
        switch (tag) {
            case 'Fire': return '#f44336';
            case 'Water': return '#2196f3';
            case 'Electric': return '#ffc107';
            case 'Ice': return '#00bcd4';
            case 'Plant': return '#4caf50';
            case 'Earth': return '#795548';
            case 'Wind': return '#90caf9';
            case 'Psionic': return '#9c27b0';
            default: return '#667eea';
        }
    };

    // Get the effect description based on skill name and value
    const getSkillEffect = (skillName, value) => {
        if (value === undefined || value === null) return null;

        const normalizedName = skillName?.toLowerCase();

        // Speed skills - value = spaces/meters per round
        if (['overland', 'surface', 'sky', 'burrow', 'underwater'].includes(normalizedName)) {
            return `${value} spaces/meters per round`;
        }

        // Jump - value corresponds to height
        if (normalizedName === 'jump') {
            const jumpHeights = {
                1: '3 ft / 1 m',
                2: '6 ft / 1.8 m',
                3: '10 ft / 3 m',
                4: '15 ft / 4.5 m',
                5: '20 ft / 6 m',
                6: '25 ft / 7.6 m',
                7: '35 ft / 10.6 m',
                8: '50 ft / 15.2 m',
                9: '70 ft / 21 m',
                10: '100 ft / 30.5 m'
            };
            return jumpHeights[value] || `${value} (unknown height)`;
        }

        // Power - value corresponds to lifting capacity
        if (normalizedName === 'power') {
            const powerWeights = {
                1: '10 lbs / 5 kg',
                2: '50 lbs / 23 kg',
                3: '100 lbs / 45 kg',
                4: '200 lbs / 90 kg',
                5: '350 lbs / 158 kg',
                6: '500 lbs / 227 kg',
                7: '750 lbs / 340 kg',
                8: '1000 lbs / 455 kg',
                9: '2500 lbs / 1135 kg',
                10: '4000 lbs / 1815 kg'
            };
            return powerWeights[value] || `${value} (unknown weight)`;
        }

        // Intelligence - value corresponds to mental capability
        if (normalizedName === 'intelligence') {
            const intelligenceLevels = {
                1: 'Feeble-minded — Slow reaction time, unable to do simple tasks',
                2: 'Deficiency — Self-aware',
                3: 'Dullness — Can follow others\' lead but can\'t figure out tasks alone',
                4: 'Normal — Can build and use tools',
                5: 'Superior — Average human intellect',
                6: 'Vastly Superior — Able to function as a leader and act independently',
                7: 'Genius — Super computer thought, speaks human languages'
            };
            return intelligenceLevels[value] || `${value} (unknown level)`;
        }

        return null;
    };

    const skillEffect = getSkillEffect(name, data?.value);

    return (
        <div>
            {/* Type and tag badges */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
                {data?.type && (
                    <DetailBadge color={getTypeColor(data.type)}>
                        {getTypeLabel(data.type)}
                    </DetailBadge>
                )}
                {data?.tag && (
                    <DetailBadge color={getTagColor(data.tag)}>
                        {data.tag}
                    </DetailBadge>
                )}
            </div>

            {/* Value display for numeric skills with effect description */}
            {data?.value !== undefined && (
                <div style={{
                    background: 'var(--tone-blue-bg)',
                    padding: '14px 16px',
                    borderRadius: '12px',
                    marginBottom: '12px',
                    border: '2px solid #90caf9',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px'
                }}>
                    <span style={{ fontSize: '24px' }}>📏</span>
                    <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '11px', color: 'var(--tone-blue-text)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                            {name} {data.value}
                        </div>
                        <div style={{ fontSize: '16px', fontWeight: '700', color: 'var(--tone-blue-text)' }}>
                            {skillEffect || data.value}
                        </div>
                    </div>
                </div>
            )}

            <InfoBox label="Description" icon="📖" variant="default">
                {data?.description || 'No description available.'}
            </InfoBox>

            {data?.gainedFrom?.length > 0 && (
                <InfoBox label="Gained From" icon="📚" variant="blue">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {data.gainedFrom.map((move, i) => (
                            <span key={i} style={{ padding: '2px 8px', background: 'var(--bg-primary)', borderRadius: '10px', fontSize: '12px', color: 'var(--tone-blue-text)', border: '1px solid #90caf9' }}>
                                {move}
                            </span>
                        ))}
                    </div>
                </InfoBox>
            )}

            {data?.species?.length > 0 && (
                <InfoBox label="Species" icon="🌟" variant="purple">
                    {data.species.join(', ')}
                </InfoBox>
            )}
        </div>
    );
};

export default PokemonSkillDetails;
