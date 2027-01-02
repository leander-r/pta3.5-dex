// ============================================================
// Detail Modal — Ability Details
// ============================================================

import React, { useMemo } from 'react';
import { GAME_DATA } from '../../data/configs.js';
import { speciesWithAbility } from '../../utils/speciesLookup.js';
import { InfoBox, DetailBadge, SpeciesLinks, ReferenceLink } from './detailModalShared.jsx';

// Ability Details Sub-component
const AbilityDetails = ({ data, name, allSpecies, openReference }) => {
    const usableBy = useMemo(() => speciesWithAbility(name, allSpecies), [name, allSpecies]);
    const description = typeof data === 'string' ? data : data?.effect || data?.description || null;
    const frequency = data?.frequency;
    const trigger = data?.trigger;

    return (
        <div>
            {/* Frequency/Trigger badges if available */}
            {(frequency || trigger) && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
                    {frequency && (
                        <DetailBadge color="#9c27b0">
                            ⏱️ {frequency}
                        </DetailBadge>
                    )}
                    {trigger && (
                        <DetailBadge color="#e91e63">
                            ⚡ Trigger
                        </DetailBadge>
                    )}
                </div>
            )}

            {trigger && (
                <InfoBox label="Trigger" icon="⚡" variant="pink">
                    {trigger}
                </InfoBox>
            )}

            {description ? (
                <InfoBox label="Effect" icon="✨" variant="purple">
                    {description}
                </InfoBox>
            ) : (
                <div style={{
                    background: 'linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%)',
                    padding: '20px',
                    borderRadius: '12px',
                    border: '2px dashed #e0e0e0',
                    textAlign: 'center',
                    color: 'var(--text-muted)'
                }}>
                    <span style={{ fontSize: '24px', display: 'block', marginBottom: '8px' }}>📋</span>
                    No description available for this ability.
                </div>
            )}

            {data?.notes && (
                <InfoBox label="Notes" icon="📝" variant="orange">
                    {data.notes}
                </InfoBox>
            )}

            <SpeciesLinks label="Usable by" species={usableBy} onSelect={(species) => openReference('pokedex', species)} />
            {GAME_DATA.abilities?.[name] && (
                <ReferenceLink onClick={() => openReference('abilities', name)}>View in Abilities</ReferenceLink>
            )}
        </div>
    );
};

export default AbilityDetails;
