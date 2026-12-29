// ============================================================
// Detail Modal — Feature Details
// ============================================================

import React from 'react';
import { InfoBox, DetailBadge } from './detailModalShared.jsx';

// Feature Details Sub-component
const FeatureDetails = ({ data, name }) => {
    // Handle missing data gracefully
    if (!data) {
        return (
            <div style={{
                background: 'linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%)',
                padding: '24px',
                borderRadius: '12px',
                border: '2px dashed #e0e0e0',
                textAlign: 'center'
            }}>
                <span style={{ fontSize: '32px', display: 'block', marginBottom: '12px' }}>📋</span>
                <div style={{ fontSize: '14px', lineHeight: '1.6', color: '#666' }}>
                    No description available yet.<br />
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Feature descriptions will be added in a future update.</span>
                </div>
            </div>
        );
    }

    return (
        <div>
            {/* Badges */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
                {data.category && (
                    <DetailBadge color="#667eea">
                        📁 {data.category}
                    </DetailBadge>
                )}
                {data.isBase && (
                    <DetailBadge color="#ff9800">
                        ⭐ Base Feature
                    </DetailBadge>
                )}
                {data.frequency && (
                    <DetailBadge color="#4caf50">
                        ⏱️ {data.frequency}
                    </DetailBadge>
                )}
            </div>

            {data.prerequisites && (
                <InfoBox label="Prerequisites" icon="🔒" variant="orange">
                    {data.prerequisites}
                </InfoBox>
            )}

            {data.trigger && (
                <InfoBox label="Trigger" icon="⚡" variant="pink">
                    {data.trigger}
                </InfoBox>
            )}

            {data.target && (
                <InfoBox label="Target" icon="🎯" variant="blue">
                    {data.target}
                </InfoBox>
            )}

            {data.effect && (
                <InfoBox label="Effect" icon="✨" variant="purple">
                    {data.effect}
                </InfoBox>
            )}

            {data.choices && data.choices.length > 0 && (
                <InfoBox label="Suggested Choices" icon="📋" variant="default">
                    {data.choices.join(', ')}
                </InfoBox>
            )}

            {data.description && !data.effect && (
                <InfoBox label="Description" icon="📖" variant="default">
                    {data.description}
                </InfoBox>
            )}
        </div>
    );
};

export default FeatureDetails;
