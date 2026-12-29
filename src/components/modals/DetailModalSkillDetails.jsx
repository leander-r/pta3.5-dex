// ============================================================
// Detail Modal — Skill Details
// ============================================================

import React from 'react';
import { InfoBox, DetailBadge } from './detailModalShared.jsx';

// Skill Details Sub-component
const SkillDetails = ({ data, getStatColor }) => (
    <div>
        {/* Stat badge with enhanced styling */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '16px', alignItems: 'center' }}>
            {data.stat && (
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 16px',
                    borderRadius: '12px',
                    background: `linear-gradient(135deg, ${getStatColor(data.stat)} 0%, ${getStatColor(data.stat)}dd 100%)`,
                    color: 'white',
                    fontWeight: '700',
                    fontSize: '14px',
                    boxShadow: `0 3px 8px ${getStatColor(data.stat)}40`
                }}>
                    <span style={{ fontSize: '16px' }}>📊</span>
                    Uses {data.stat}
                </div>
            )}
            {data.type && (
                <DetailBadge color="#667eea">
                    {data.type}
                </DetailBadge>
            )}
        </div>

        {/* Roll info */}
        <div style={{
            background: 'linear-gradient(135deg, #e3f2fd 0%, #e8eaf6 100%)',
            padding: '14px 16px',
            borderRadius: '12px',
            marginBottom: '12px',
            border: '2px solid #90caf9',
            display: 'flex',
            alignItems: 'center',
            gap: '12px'
        }}>
            <span style={{ fontSize: '24px' }}>🎲</span>
            <div>
                <div style={{ fontSize: '11px', color: '#1565c0', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Roll</div>
                <div style={{ fontSize: '16px', fontWeight: '700', color: '#0d47a1' }}>1d20 + {data.stat} modifier</div>
            </div>
        </div>

        <InfoBox label="Description" icon="📖" variant="default">
            {data.description || 'No description available.'}
        </InfoBox>
    </div>
);

export default SkillDetails;
