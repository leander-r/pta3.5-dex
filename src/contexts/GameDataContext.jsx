// ============================================================
// Game Data Context
// ============================================================
// Provides GAME_DATA and the shared custom move and origin catalogs

import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { GAME_DATA } from '../data/configs.js';
import { gameDataLoadPromise } from '../data/gameDataLoader.js';

const GameDataContext = createContext(null);

export const useGameData = () => {
    const context = useContext(GameDataContext);
    if (!context) {
        throw new Error('useGameData must be used within GameDataProvider');
    }
    return context;
};

export const GameDataProvider = ({ children }) => {
    // Custom moves — a shared catalog (same shape as GAME_DATA.moves entries) so a
    // move created for one Pokémon can be taught to any other Pokémon afterward,
    // not just the one it was invented for. DataProvider persists this too.
    const [customMoves, setCustomMoves] = useState([]);
    // Custom Origins — a shared catalog (same shape as GAME_DATA.origins entries),
    // usable by any trainer, not just the one it was invented for. DataProvider persists this too.
    const [customOrigins, setCustomOrigins] = useState([]);
    const [gameDataLoaded, setGameDataLoaded] = useState(GAME_DATA._loaded || false);

    // Wait for game data to load; catch network failures so the UI never hangs
    useEffect(() => {
        gameDataLoadPromise
            .then(loaded => setGameDataLoaded(loaded))
            .catch(() => setGameDataLoaded(true)); // unblock spinner on error
    }, []);

    const value = useMemo(() => ({
        // Game Data
        GAME_DATA,
        gameDataLoaded,

        // Custom Moves
        customMoves,
        setCustomMoves,

        // Custom Origins
        customOrigins,
        setCustomOrigins
    }), [
        GAME_DATA, gameDataLoaded, customMoves, setCustomMoves, customOrigins, setCustomOrigins
    ]);

    return (
        <GameDataContext.Provider value={value}>
            {children}
        </GameDataContext.Provider>
    );
};

export default GameDataContext;
