// ============================================================
// Detail Modal — Move Details
// ============================================================

import React, { useMemo } from 'react';
import { GAME_DATA } from '../../data/configs.js';
import { speciesWithMove } from '../../utils/speciesLookup.js';
import { getTypeColor } from '../../utils/typeUtils.js';
import { InfoBox, StatBox, DetailBadge, SpeciesLinks, ReferenceLink } from './detailModalShared.jsx';
import MoveCategoryIcon from '../common/MoveCategoryIcon.jsx';

// Move Details Sub-component
const MoveDetails = ({ data, name, allSpecies, openReference, getContestTypeColor }) => {
    const learnedBy = useMemo(() => speciesWithMove(name, allSpecies), [name, allSpecies]);
    return (
    <div>
        {/* Type/Category badges */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
            <DetailBadge color={getTypeColor(data.type)}>
                {data.type}
            </DetailBadge>
            <DetailBadge color={data.category === 'Physical' ? '#f44336' : data.category === 'Special' ? '#2196f3' : '#9e9e9e'}>
                <MoveCategoryIcon category={data.category} /> {data.category}
            </DetailBadge>
            {data.frequency && (
                <DetailBadge color="#ff9800">
                    ⏱️ {data.frequency}
                </DetailBadge>
            )}
        </div>

        {/* Stats grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: '10px', marginBottom: '16px' }}>
            {data.damage && (
                <StatBox label="Damage" value={data.damage} color="#f44336" />
            )}
            {data.ac && (
                <StatBox label="Accuracy" value={data.ac} color="#2196f3" />
            )}
            {data.range && (
                <StatBox label="Range" value={data.range} color="#9c27b0" />
            )}
        </div>

        {data.effect && (
            <InfoBox label="Target / Effect" icon="🎯" variant="green">
                {data.effect}
            </InfoBox>
        )}

        {data.description && (
            <InfoBox label="Description" icon="📖" variant="default">
                {data.description}
            </InfoBox>
        )}

        {(data.contestType || data.contestEffect || data.contest) && (
            <InfoBox label="Contest" icon="🎭" variant="pink">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: data.contestEffect || data.contest ? '8px' : 0 }}>
                    {data.contestType && (
                        <DetailBadge color={getContestTypeColor(data.contestType)}>
                            {data.contestType}
                        </DetailBadge>
                    )}
                    {data.contestDice && (
                        <span style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--tone-purple-text)' }}>
                            🎲 {data.contestDice}
                        </span>
                    )}
                </div>
                {data.contestEffect && <div>{data.contestEffect}</div>}
                {data.contest && !data.contestType && <div>{data.contest}</div>}
            </InfoBox>
        )}

        {data.notes && (
            <InfoBox label="Notes" icon="📝" variant="orange">
                {data.notes}
            </InfoBox>
        )}

        <SpeciesLinks label="Learned by" species={learnedBy} onSelect={(species) => openReference('pokedex', species)} />
        {GAME_DATA.moves?.[name] && (
            <ReferenceLink onClick={() => openReference('moves', name)}>View in Moves Database</ReferenceLink>
        )}
    </div>
    );
};

export default MoveDetails;
