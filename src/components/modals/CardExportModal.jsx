// ============================================================
// Card Export Modal Component
// ============================================================
// Modal for exporting trainer/team/pokemon cards as images or text

import React, { useState } from 'react';
import { copyToClipboard, downloadCardAsImage } from '../../utils/exportUtils.js';
import { calculatePokemonHP } from '../../utils/dataUtils.js';
import useModalKeyboard from '../../hooks/useModalKeyboard.js';
import { useConfirmModal, useModal, useTrainerContext, usePokemonContext, useData } from '../../contexts/index.js';
import PokemonSpritePicker from '../battle/PokemonSpritePicker.jsx';
import TrainerCard from './CardExportModalTrainerCard.jsx';
import TeamCard from './CardExportModalTeamCard.jsx';
import PokemonCard from './CardExportModalPokemonCard.jsx';
import useTabListKeyboard from '../../hooks/useTabListKeyboard.js';
import EmptyState from '../common/EmptyState.jsx';

const CardExportModal = () => {
    const onTabKeyDown = useTabListKeyboard();
    // Get from contexts
    const { showCardModal, setShowCardModal, cardType, setCardType, selectedCardPokemon, setSelectedCardPokemon } = useModal();
    const { showConfirm } = useConfirmModal();
    const { trainer } = useTrainerContext();
    const { party, reserve } = usePokemonContext();
    const { exportTrainerText, exportTeamText, exportPokemonText } = useData();

    // Combine party and reserve for all pokemon
    const allPokemon = [...(party || []), ...(reserve || [])];

    const [isExporting, setIsExporting] = useState(false);
    const handleClose = () => setShowCardModal(false);

    const { modalRef } = useModalKeyboard(showCardModal, handleClose);

    if (!showCardModal) return null;

    const handleCopyText = () => {
        let text = '';
        if (cardType === 'trainer') {
            text = exportTrainerText(trainer);
        } else if (cardType === 'team') {
            text = exportTeamText(trainer, party);
        } else if (selectedCardPokemon) {
            text = exportPokemonText(selectedCardPokemon);
        }
        if (text) copyToClipboard(text);
    };

    const handleDownloadImage = async () => {
        let cardId, filename;
        if (cardType === 'trainer') {
            cardId = 'trainerCardExport';
            filename = `${trainer.name || 'trainer'}-card`;
        } else if (cardType === 'team') {
            cardId = 'teamCardExport';
            filename = `${trainer.name || 'trainer'}-team-card`;
        } else {
            cardId = 'pokemonCardExport';
            filename = `${selectedCardPokemon?.name || 'pokemon'}-card`;
        }
        setIsExporting(true);
        try {
            await downloadCardAsImage(cardId, filename);
        } catch (err) {
            const cardText = err.cardText || '';
            showConfirm({
                title: 'Export Failed',
                message: 'Image export failed. Would you like to copy the card data as text instead?',
                confirmLabel: 'Copy Text',
                onConfirm: () => copyToClipboard(cardText, 'Card data copied to clipboard!')
            });
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="modal-overlay" onClick={handleClose} role="presentation">
            <div
                ref={modalRef}
                className="modal"
                style={{ maxWidth: cardType === 'team' ? '680px' : '550px', maxHeight: '90vh', overflow: 'auto' }}
                onClick={e => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="card-export-modal-title"
            >
                <div
                    className="modal-header"
                    style={{
                        background: 'linear-gradient(135deg, #f5a623, #f7b731)',
                        color: 'white',
                        margin: '-25px -25px 20px -25px',
                        padding: '18px 20px',
                        borderRadius: '17px 17px 0 0',
                        borderBottom: 'none'
                    }}
                >
                    <h3
                        id="card-export-modal-title"
                        style={{
                            color: '#1a1a2e',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            margin: 0,
                            fontSize: '18px',
                            fontWeight: '800',
                            textShadow: '0 1px 2px rgba(0,0,0,0.2)'
                        }}
                    >
                        <span style={{ fontSize: '22px' }}>📇</span>
                        Export Character Card
                    </h3>
                    <button
                        onClick={handleClose}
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

                <div className="mb-15">
                    <div className="tabs" role="tablist" aria-label="Card type" onKeyDown={onTabKeyDown}>
                        <button
                            className={`tab ${cardType === 'trainer' ? 'active' : ''}`} role="tab" aria-selected={cardType === 'trainer'} tabIndex={cardType === 'trainer' ? 0 : -1}
                            onClick={() => setCardType('trainer')}
                        >
                            Trainer
                        </button>
                        <button
                            className={`tab ${cardType === 'team' ? 'active' : ''}`} role="tab" aria-selected={cardType === 'team'} tabIndex={cardType === 'team' ? 0 : -1}
                            onClick={() => setCardType('team')}
                        >
                            Team Card
                        </button>
                        <button
                            className={`tab ${cardType === 'pokemon' ? 'active' : ''}`} role="tab" aria-selected={cardType === 'pokemon'} tabIndex={cardType === 'pokemon' ? 0 : -1}
                            onClick={() => setCardType('pokemon')}
                        >
                            Pokémon
                        </button>
                    </div>

                    {cardType === 'pokemon' && (
                        <div className="mt-10">
                            <PokemonSpritePicker
                                party={allPokemon}
                                selectedId={selectedCardPokemon?.id}
                                onSelect={(id) => setSelectedCardPokemon(allPokemon.find(p => p.id === id))}
                                getHP={(p) => {
                                    const max = calculatePokemonHP(p);
                                    return { current: Math.max(0, max - (p.currentDamage || 0)), max };
                                }}
                            />
                        </div>
                    )}
                </div>

                {/* Trainer Card Preview */}
                {cardType === 'trainer' && (
                    <TrainerCard trainer={trainer} pokemon={allPokemon} />
                )}

                {/* Team Card Preview */}
                {cardType === 'team' && (
                    <TeamCard trainer={trainer} party={party} />
                )}

                {/* Pokemon Card Preview */}
                {cardType === 'pokemon' && selectedCardPokemon && (
                    <PokemonCard poke={selectedCardPokemon} />
                )}

                {cardType === 'pokemon' && !selectedCardPokemon && (
                    <EmptyState icon="🎴" title="Select a Pokémon above to preview their card" />
                )}

                {/* Action Buttons */}
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '20px', flexWrap: 'wrap' }}>
                    <button
                        className="btn btn-secondary"
                        onClick={handleCopyText}
                        disabled={cardType === 'pokemon' && !selectedCardPokemon}
                        title="Copy a Discord-ready text version of this card to your clipboard"
                    >
                        📋 Copy Text
                    </button>
                    <button
                        className="btn btn-primary"
                        onClick={handleDownloadImage}
                        disabled={(cardType === 'pokemon' && !selectedCardPokemon) || isExporting}
                        title="Save this card as a PNG image you can share anywhere"
                    >
                        {isExporting ? (
                            <>
                                <span aria-hidden="true" style={{
                                    display: 'inline-block', width: '14px', height: '14px', marginRight: '8px', verticalAlign: '-2px',
                                    border: '2px solid rgba(255,255,255,0.4)', borderTopColor: 'white', borderRadius: '50%',
                                    animation: 'spin 0.8s linear infinite'
                                }} />
                                Exporting…
                            </>
                        ) : '📷 Download Image'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CardExportModal;
