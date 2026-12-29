// ============================================================
// Pokedex Context
// ============================================================
// Pokédex data, its load state and custom species. Separate from GameDataContext so
// components that only read GAME_DATA don't re-render when species load or change.

import { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { loadPokedexFromGitHub } from '../data/pokedexLoader.js';

const PokedexContext = createContext(null);

export const usePokedex = () => {
    const context = useContext(PokedexContext);
    if (!context) {
        throw new Error('usePokedex must be used within PokedexProvider');
    }
    return context;
};

export const PokedexProvider = ({ children }) => {
    const [pokedex, setPokedex] = useState([]);
    // Custom species owned here; DataProvider populates this after loading saved data
    const [customSpecies, setCustomSpecies] = useState([]);
    const [pokedexLoading, setPokedexLoading] = useState(true);
    const [pokedexError, setPokedexError] = useState(null);

    // Fetch Pokedex (uses shared loader with timeout and caching)
    useEffect(() => {
        loadPokedexFromGitHub(setPokedex, setPokedexLoading, setPokedexError);
    }, []);

    const value = useMemo(() => ({
        pokedex,
        pokedexLoading,
        pokedexError,
        customSpecies,
        setCustomSpecies
    }), [pokedex, pokedexLoading, pokedexError, customSpecies, setCustomSpecies]);

    return (
        <PokedexContext.Provider value={value}>
            {children}
        </PokedexContext.Provider>
    );
};

export default PokedexContext;
