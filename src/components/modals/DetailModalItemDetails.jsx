// ============================================================
// Detail Modal — Item Details
// ============================================================

import React from 'react';
import { InfoBox, DetailBadge } from './detailModalShared.jsx';

// Item Details Sub-component
const ItemDetails = ({ data }) => (
    <div>
        {/* Badges */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px', alignItems: 'center' }}>
            {data.type && (
                <DetailBadge color="#667eea">
                    📦 {data.type}
                </DetailBadge>
            )}
            {data.category && (
                <DetailBadge color="#ff9800">
                    📁 {data.category}
                </DetailBadge>
            )}
        </div>

        {/* Price display */}
        {data.price !== undefined && (
            <div style={{
                background: 'var(--tone-orange-bg)',
                padding: '14px 16px',
                borderRadius: '12px',
                marginBottom: '12px',
                border: '2px solid #ffd54f',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
            }}>
                <span style={{ fontSize: '24px' }}>💰</span>
                <div>
                    <div style={{ fontSize: '11px', color: 'var(--tone-orange-text)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Price</div>
                    <div style={{ fontSize: '20px', fontWeight: '800', color: 'var(--tone-orange-text)' }}>₽{data.price?.toLocaleString() || 0}</div>
                </div>
            </div>
        )}

        <InfoBox label="Effect" icon="✨" variant="green">
            {data.effect || data.description || 'No description available.'}
        </InfoBox>

        {data.notes && (
            <InfoBox label="Notes" icon="📝" variant="orange">
                {data.notes}
            </InfoBox>
        )}
    </div>
);

export default ItemDetails;
