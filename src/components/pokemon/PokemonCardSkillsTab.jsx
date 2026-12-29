// ============================================================
// Pokemon Card — Skills Tab
// ============================================================

import React from 'react';
import { useGameData, useDetailModal, useHelp } from '../../contexts/index.js';
import { HELP_BTN_STYLE } from '../common/helpBtnStyle.js';

const PokemonCardSkillsTab = ({ pokemon }) => {
    const { GAME_DATA } = useGameData();
    const { showDetail } = useDetailModal();
    const { showHelp } = useHelp();

    return (
        <div>
            <div style={{ marginBottom: '10px', fontSize: '12px', color: '#666', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>Pokemon Skills (from species data)</span>
                <button
                    onClick={() => showHelp('pokemon-skills')}
                    style={HELP_BTN_STYLE}
                    aria-label="Help: Pokémon Skills"
                    title="About Pokémon skills"
                >?</button>
            </div>

            {(pokemon.pokemonSkills || []).filter(s => s.name && (s.value === undefined || s.value > 0)).length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
                    No skills data for this species
                </div>
            ) : (
                <div className="detail-tile-grid">
                    {(pokemon.pokemonSkills || []).filter(s => s.name && (s.value === undefined || s.value > 0)).map((skill, idx) => (
                        <div
                            key={idx}
                            onClick={() => {
                                if (showDetail) {
                                    // Try exact match first, then case-insensitive search
                                    let skillData = GAME_DATA?.pokemonSkills?.[skill.name];
                                    if (!skillData && GAME_DATA?.pokemonSkills) {
                                        // Try to find a matching skill name (handles "Mindlock" vs "Mind Lock", etc.)
                                        const normalizedName = skill.name.toLowerCase().replace(/\s+/g, '');
                                        const matchingKey = Object.keys(GAME_DATA.pokemonSkills).find(key =>
                                            key.toLowerCase().replace(/\s+/g, '') === normalizedName
                                        );
                                        if (matchingKey) skillData = GAME_DATA.pokemonSkills[matchingKey];
                                    }
                                    showDetail('pokemonSkill', skill.name, { ...skillData, value: skill.value });
                                }
                            }}
                            className="detail-tile"
                            style={{
                                borderTop: `3px solid ${skill.value !== undefined ? 'var(--skill-value-color, #9c27b0)' : 'var(--skill-no-value-color, #4caf50)'}`,
                                cursor: showDetail ? 'pointer' : 'default'
                            }}
                        >
                            <div style={{ fontWeight: 'bold', fontSize: '13px' }}>
                                {skill.name}
                            </div>
                            {skill.value !== undefined && (
                                <div style={{
                                    padding: '2px 10px',
                                    background: 'var(--skill-value-color, #9c27b0)',
                                    color: 'white',
                                    borderRadius: '12px',
                                    fontSize: '12px',
                                    fontWeight: 'bold'
                                }}>
                                    {skill.value}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default PokemonCardSkillsTab;
