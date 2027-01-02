// ============================================================
// Pokemon Card — Evolution Tab
// ============================================================

import React from 'react';
import { getPokemonDisplayImage } from '../../utils/pokemonSprite.js';
import { getEvolutionLine } from '../../utils/evolutionLine.js';
import EvolutionLine from './EvolutionLine.jsx';
import { useConfirmModal, usePokemonContext, usePokedex } from '../../contexts/index.js';

const PokemonCardEvolutionTab = ({ pokemon, evolvePokemon, devolvePokemon }) => {
    const { getEvolutionOptions } = usePokemonContext();
    const { showConfirm } = useConfirmModal();
    const { customSpecies } = usePokedex();
    const line = pokemon.species ? getEvolutionLine(pokemon, customSpecies) : null;

    return (
        <div>
            {line?.stages.length > 1 && <EvolutionLine line={line} />}
            {getEvolutionOptions && (() => {
                const { canEvolve, canDevolve } = getEvolutionOptions(pokemon);
                return (
                    <>
                        {canEvolve && canEvolve.length > 0 && (
                            <div style={{ marginBottom: '15px' }}>
                                <h4 style={{ marginBottom: '10px' }}>Evolution Options</h4>
                                <div className="detail-tile-grid">
                                {canEvolve.map((evo, idx) => (
                                    <div
                                        key={idx}
                                        className={`detail-tile evolution-option-card ${evo.canEvolveNow ? 'can-evolve' : 'cannot-evolve'}`}
                                    >
                                        <div style={{
                                            width: '44px', height: '44px', borderRadius: '50%', overflow: 'hidden',
                                            background: 'var(--gradient-purple)',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px'
                                        }}>
                                            {getPokemonDisplayImage({ species: evo.species, regionalForm: evo.regionalForm }) ? (
                                                <img
                                                    src={getPokemonDisplayImage({ species: evo.species, regionalForm: evo.regionalForm })}
                                                    alt=""
                                                    onError={(e) => { e.target.style.display = 'none'; }}
                                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                />
                                            ) : '🔴'}
                                        </div>
                                        <div style={{ fontWeight: 'bold', fontSize: '13px' }}>
                                            {evo.regionalForm ? `${evo.regionalForm} ${evo.species}` : evo.species}
                                        </div>
                                        <div className="text-muted" style={{ fontSize: '11px' }}>
                                            {evo.reason || evo.requirement}
                                            {evo.note && ` (${evo.note})`}
                                        </div>
                                        {evo.canEvolveNow && evolvePokemon && (
                                            <button
                                                onClick={() => {
                                                    showConfirm({
                                                        title: 'Evolve Pokémon',
                                                        message: `Evolve ${pokemon.name || pokemon.species} into ${evo.regionalForm ? `${evo.regionalForm} ${evo.species}` : evo.species}? This changes its stats, sprite, and available moves/abilities.`,
                                                        onConfirm: () => evolvePokemon(pokemon.id, evo.species, evo.regionalForm, evo.needsItem)
                                                    });
                                                }}
                                                style={{
                                                    marginTop: '2px',
                                                    padding: '6px 12px',
                                                    background: 'var(--gradient-purple)',
                                                    color: 'white',
                                                    border: 'none',
                                                    borderRadius: '6px',
                                                    cursor: 'pointer',
                                                    fontSize: '12px'
                                                }}
                                            >
                                                Evolve{evo.needsItem ? ` (uses ${evo.needsItem})` : ''}
                                            </button>
                                        )}
                                    </div>
                                ))}
                                </div>
                            </div>
                        )}

                        {canDevolve && devolvePokemon && (
                            <div>
                                <h4 style={{ marginBottom: '10px' }}>Devolution</h4>
                                <div className="detail-tile-grid">
                                <div className="detail-tile evolution-option-card devolve">
                                    <div style={{
                                        width: '44px', height: '44px', borderRadius: '50%', overflow: 'hidden',
                                        background: 'var(--gradient-purple)',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px'
                                    }}>
                                        {getPokemonDisplayImage({ species: canDevolve.species }) ? (
                                            <img
                                                src={getPokemonDisplayImage({ species: canDevolve.species })}
                                                alt=""
                                                onError={(e) => { e.target.style.display = 'none'; }}
                                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                            />
                                        ) : '🔴'}
                                    </div>
                                    <div style={{ fontWeight: 'bold', fontSize: '13px' }}>{canDevolve.species}</div>
                                    <div className="text-muted" style={{ fontSize: '11px' }}>
                                        Revert to previous form
                                    </div>
                                    <button
                                        onClick={() => {
                                            showConfirm({
                                                title: 'Devolve Pokémon',
                                                message: `Revert ${pokemon.name || pokemon.species} to ${canDevolve.species}? This changes its stats, sprite, and available moves/abilities.`,
                                                danger: true,
                                                onConfirm: () => devolvePokemon(pokemon.id, canDevolve.species)
                                            });
                                        }}
                                        style={{
                                            marginTop: '2px',
                                            padding: '6px 12px',
                                            background: '#f44336',
                                            color: 'white',
                                            border: 'none',
                                            borderRadius: '6px',
                                            cursor: 'pointer',
                                            fontSize: '12px'
                                        }}
                                    >
                                        Devolve
                                    </button>
                                </div>
                                </div>
                            </div>
                        )}

                        {(!canEvolve || canEvolve.length === 0) && !canDevolve && (
                            <div className="text-light" style={{ textAlign: 'center', padding: '20px' }}>
                                No evolution options available for {pokemon.species || 'this Pokemon'}
                            </div>
                        )}
                    </>
                );
            })()}
        </div>
    );
};

export default PokemonCardEvolutionTab;
