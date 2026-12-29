// ============================================================
// Pokemon Card — Expanded Header
// ============================================================

import React, { useState } from 'react';

const PokemonCardHeader = ({ pokemon, updatePokemon, setEditing, restorePokemon, primaryColor, secondaryColor }) => {
    // The Pokemon as it was when editing opened, for Cancel to go back to.
    // This header mounts when editing starts, so the initial value is the right moment.
    const [snapshot] = useState(() => ({ ...pokemon }));

    return (
        <div style={{
            background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`,
            padding: '15px',
            color: 'white'
        }}>
            <div className="pokemon-expanded-header">
                <div className="pokemon-expanded-header-left">
                    <input
                        type="text"
                        value={pokemon.name || ''}
                        onChange={(e) => updatePokemon({ name: e.target.value })}
                        placeholder="Nickname"
                        className="pokemon-expanded-nickname"
                        style={{
                            background: 'rgba(255,255,255,0.2)',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '8px 12px',
                            color: 'white',
                            fontSize: '16px',
                            fontWeight: 'bold',
                        }}
                    />
                </div>
                <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                    <button
                        onClick={() => {
                            if (snapshot && restorePokemon) {
                                restorePokemon(snapshot);
                            }
                            setEditing(false);
                        }}
                        style={{
                            background: 'rgba(0,0,0,0.25)',
                            border: '1px solid rgba(255,255,255,0.3)',
                            borderRadius: '6px',
                            padding: '8px 12px',
                            color: 'white',
                            cursor: 'pointer'
                        }}
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => setEditing(false)}
                        style={{
                            background: 'rgba(255,255,255,0.2)',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '8px 12px',
                            color: 'white',
                            cursor: 'pointer'
                        }}
                    >
                        Done
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PokemonCardHeader;
