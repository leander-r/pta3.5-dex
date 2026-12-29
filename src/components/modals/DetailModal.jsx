// ============================================================
// Detail Modal Component
// ============================================================
// Shows full info for moves, features, abilities, skills, items

import React, { useMemo } from 'react';
import { getTypeColor, getContrastTextColor } from '../../utils/typeUtils.js';
import useModalKeyboard from '../../hooks/useModalKeyboard.js';
import { useDetailModal, usePokedex, useUI } from '../../contexts/index.js';
import MoveDetails from './DetailModalMoveDetails.jsx';
import FeatureDetails from './DetailModalFeatureDetails.jsx';
import AbilityDetails from './DetailModalAbilityDetails.jsx';
import SkillDetails from './DetailModalSkillDetails.jsx';
import PokemonSkillDetails from './DetailModalPokemonSkillDetails.jsx';
import ItemDetails from './DetailModalItemDetails.jsx';

const DetailModal = () => {
    // Get state from context
    const { detailModal, setDetailModal } = useDetailModal();
    const closeModal = () => setDetailModal({ show: false, type: '', name: '', data: null });

    const { pokedex, customSpecies } = usePokedex();
    const { openReference } = useUI();
    const allSpecies = useMemo(() => [...(pokedex || []), ...(customSpecies || [])], [pokedex, customSpecies]);
    const lookup = {
        name: detailModal.name,
        allSpecies,
        openReference: (section, name) => { closeModal(); openReference(section, name); }
    };

    const { modalRef } = useModalKeyboard(detailModal.show, closeModal);

    if (!detailModal.show) return null;

    const getHeaderBackground = () => {
        switch (detailModal.type) {
            case 'move':
                return `linear-gradient(135deg, ${getTypeColor(detailModal.data?.type)}, ${getTypeColor(detailModal.data?.type)}dd)`;
            case 'feature':
                return 'var(--gradient-purple)';
            case 'ability':
                return 'linear-gradient(135deg, #f093fb, #f5576c)';
            case 'skill':
                return 'linear-gradient(135deg, #4facfe, #00f2fe)';
            case 'pokemonSkill':
                return 'linear-gradient(135deg, #9c27b0, #4caf50)';
            case 'item':
                return 'linear-gradient(135deg, #fa709a, #fee140)';
            default:
                return 'var(--gradient-purple)';
        }
    };

    const headerText = detailModal.type === 'move'
        ? getContrastTextColor(getTypeColor(detailModal.data?.type))
        : ['ability', 'skill', 'item'].includes(detailModal.type) ? '#1a1a2e' : 'white';

    const getIcon = () => {
        switch (detailModal.type) {
            case 'move': return '⚔️';
            case 'feature': return '⚡';
            case 'ability': return '✨';
            case 'skill': return '🎯';
            case 'pokemonSkill': return '🐾';
            case 'item': return '🎒';
            default: return '📋';
        }
    };

    const getContestTypeColor = (contestType) => {
        switch (contestType) {
            case 'Beauty': return '#e91e63';
            case 'Cool': return '#2196f3';
            case 'Cute': return '#ff9800';
            case 'Smart': return '#4caf50';
            case 'Tough': return '#795548';
            default: return '#9c27b0';
        }
    };

    const getStatColor = (stat) => {
        const colors = {
            HP: '#4caf50',
            ATK: '#f44336',
            DEF: '#2196f3',
            SATK: '#9c27b0',
            SDEF: '#ff9800',
            SPD: '#00bcd4'
        };
        return colors[stat] || '#667eea';
    };

    return (
        <div className="modal-overlay" onClick={closeModal} role="presentation">
            <div
                ref={modalRef}
                className="modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="detail-modal-title"
                style={{ maxWidth: 'min(95vw, 550px)', width: '100%', maxHeight: '80vh', overflow: 'auto' }}
                onClick={e => e.stopPropagation()}
            >
                <div
                    className="modal-header"
                    style={{
                        background: getHeaderBackground(),
                        color: 'white',
                        margin: '-25px -25px 20px -25px',
                        padding: '18px 20px',
                        borderRadius: '17px 17px 0 0',
                        borderBottom: 'none'
                    }}
                >
                    <h3
                        id="detail-modal-title"
                        style={{
                            color: headerText,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            margin: 0,
                            fontSize: '18px',
                            fontWeight: '800',
                            textShadow: '0 1px 2px rgba(0,0,0,0.2)'
                        }}
                    >
                        <span style={{ fontSize: '22px' }}>{getIcon()}</span>
                        {detailModal.name}
                    </h3>
                    <button
                        onClick={closeModal}
                        className="modal-close-btn"
                        aria-label="Close modal"
                        title="Close"
                        style={{
                            background: 'rgba(255,255,255,0.2)',
                            border: '2px solid rgba(255,255,255,0.3)',
                            fontSize: '18px',
                            cursor: 'pointer',
                            color: 'white',
                            borderRadius: '50%',
                            width: '36px',
                            height: '36px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.2s ease',
                            fontWeight: 'bold'
                        }}
                    >
                        ×
                    </button>
                </div>

                <div className="p-20">
                    {/* Move Details */}
                    {detailModal.type === 'move' && detailModal.data && (
                        <MoveDetails key={detailModal.name} {...lookup} data={detailModal.data} getContestTypeColor={getContestTypeColor} />
                    )}

                    {/* Feature Details */}
                    {detailModal.type === 'feature' && (
                        <FeatureDetails data={detailModal.data} name={detailModal.name} />
                    )}

                    {/* Ability Details */}
                    {detailModal.type === 'ability' && (
                        <AbilityDetails key={detailModal.name} {...lookup} data={detailModal.data} />
                    )}

                    {/* Skill Details */}
                    {detailModal.type === 'skill' && detailModal.data && (
                        <SkillDetails data={detailModal.data} getStatColor={getStatColor} />
                    )}

                    {/* Pokemon Skill Details */}
                    {detailModal.type === 'pokemonSkill' && (
                        <PokemonSkillDetails data={detailModal.data} name={detailModal.name} />
                    )}

                    {/* Item Details */}
                    {detailModal.type === 'item' && detailModal.data && (
                        <ItemDetails data={detailModal.data} />
                    )}
                </div>
            </div>
        </div>
    );
};

export default DetailModal;
