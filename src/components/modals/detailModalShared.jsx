// ============================================================
// Shared pieces of the Detail Modal
// ============================================================

import React, { useState } from 'react';

// Shared styles for info boxes
export const InfoBox = ({ label, icon, children, variant = 'default' }) => {
    const variants = {
        default: { bg: 'linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%)', border: '#e0e0e0', labelColor: '#666', textColor: '#333' },
        orange: { bg: 'linear-gradient(135deg, #fff8e7 0%, #fff3e0 100%)', border: '#ffc966', labelColor: '#e65100', textColor: '#bf360c' },
        purple: { bg: 'linear-gradient(135deg, #f3e5f5 0%, #ede7f6 100%)', border: '#ce93d8', labelColor: '#7b1fa2', textColor: '#4a148c' },
        blue: { bg: 'linear-gradient(135deg, #e3f2fd 0%, #e8eaf6 100%)', border: '#90caf9', labelColor: '#1565c0', textColor: '#0d47a1' },
        green: { bg: 'linear-gradient(135deg, #e8f5e9 0%, #f1f8e9 100%)', border: '#a5d6a7', labelColor: '#2e7d32', textColor: '#1b5e20' },
        red: { bg: 'linear-gradient(135deg, #ffebee 0%, #fce4ec 100%)', border: '#ef9a9a', labelColor: '#c62828', textColor: '#b71c1c' },
        pink: { bg: 'linear-gradient(135deg, #fce4ec 0%, #f3e5f5 100%)', border: '#f8bbd9', labelColor: '#ad1457', textColor: '#880e4f' }
    };
    const v = variants[variant] || variants.default;
    return (
        <div style={{
            background: v.bg,
            padding: '14px 16px',
            borderRadius: '12px',
            marginBottom: '12px',
            border: `2px solid ${v.border}`,
            position: 'relative'
        }}>
            <div style={{
                fontSize: '11px',
                color: v.labelColor,
                fontWeight: '700',
                marginBottom: '6px',
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
            }}>
                {icon && <span>{icon}</span>}
                {label}
            </div>
            <div style={{ fontSize: '14px', lineHeight: '1.6', color: v.textColor }}>
                {children}
            </div>
        </div>
    );
};

// Stat box for move stats
export const StatBox = ({ label, value, color }) => (
    <div style={{
        background: `linear-gradient(135deg, ${color}15 0%, ${color}08 100%)`,
        padding: '12px',
        borderRadius: '10px',
        textAlign: 'center',
        border: `2px solid ${color}30`,
        transition: 'transform 0.2s ease, box-shadow 0.2s ease'
    }}>
        <div style={{ fontSize: '10px', color: color, fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</div>
        <div style={{ fontSize: '18px', fontWeight: '800', color: color, marginTop: '4px' }}>{value}</div>
    </div>
);

// Badge component for tags
export const DetailBadge = ({ children, color, textColor = 'white' }) => (
    <span style={{
        padding: '5px 14px',
        borderRadius: '20px',
        fontSize: '12px',
        fontWeight: '700',
        background: `linear-gradient(135deg, ${color} 0%, ${color}dd 100%)`,
        color: textColor,
        boxShadow: `0 2px 4px ${color}40`,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px'
    }}>
        {children}
    </span>
);

const SPECIES_SHOWN = 16;

// "Learned by" / "Usable by": each species opens its Pokédex entry
export const SpeciesLinks = ({ label, species, onSelect }) => {
    const [showAll, setShowAll] = useState(false);
    if (species.length === 0) return null;
    const shown = showAll ? species : species.slice(0, SPECIES_SHOWN);
    const style = { padding: '6px 12px', borderRadius: '16px', border: 'none', background: '#1565c0', color: 'white', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' };
    return (
        <InfoBox label={`${label} (${species.length})`} icon="🐾" variant="blue">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {shown.map(name => (
                    <button key={name} title="Open in the Pokédex" onClick={() => onSelect(name)} style={style}>{name}</button>
                ))}
                {shown.length < species.length && (
                    <button onClick={() => setShowAll(true)} style={{ ...style, background: 'white', color: '#1565c0', border: '1px solid #1565c0' }}>
                        +{species.length - shown.length} more
                    </button>
                )}
            </div>
        </InfoBox>
    );
};

export const ReferenceLink = ({ children, onClick }) => (
    <button
        onClick={onClick}
        style={{ background: 'none', border: 'none', padding: '6px 0', color: 'var(--purple-text)', fontSize: '13px', fontWeight: 'bold', cursor: 'pointer', textDecoration: 'underline' }}
    >
        {children} →
    </button>
);
