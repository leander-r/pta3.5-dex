// ============================================================
// App Providers Component
// ============================================================
// Composes all context providers for the application.
//
// Provider order matters — outer providers are available to inner ones:
//   1. UIProvider           — navigation, save indicator, notifications, Pokémon edit
//   2. ThemeProvider        — theme and compact mode
//   3. HelpProvider         — help topics, Getting Started, Help Hub
//   4. ModalProvider        — open/closed state of the other modals
//   5. ConfirmModalProvider — confirm/prompt dialog
//   6. DetailModalProvider  — info popup
//   7. FilterProvider       — reference tab filter state
//   8. GameDataProvider     — GAME_DATA, custom moves and origins
//   9. PokedexProvider      — Pokédex and custom species
//   10. TrainerProvider      — trainer state and actions
//   11. DataProvider         — Save/Load/Export; owns inventory
//   12. PokemonProvider      — Pokémon CRUD and move learning

import React from 'react';
import {
    UIProvider,
    ThemeProvider,
    HelpProvider,
    ModalProvider,
    ConfirmModalProvider,
    DetailModalProvider,
    FilterProvider,
    GameDataProvider,
    PokedexProvider,
    TrainerProvider,
    DataProvider,
    PokemonProvider
} from '../contexts/index.js';

const AppProviders = ({ children }) => (
    <UIProvider>
        <ThemeProvider>
            <HelpProvider>
                <ModalProvider>
                    <ConfirmModalProvider>
                        <DetailModalProvider>
                            <FilterProvider>
                                <GameDataProvider>
                                    <PokedexProvider>
                                        <TrainerProvider>
                                            <DataProvider>
                                                <PokemonProvider>
                                                    {children}
                                                </PokemonProvider>
                                            </DataProvider>
                                        </TrainerProvider>
                                    </PokedexProvider>
                                </GameDataProvider>
                            </FilterProvider>
                        </DetailModalProvider>
                    </ConfirmModalProvider>
                </ModalProvider>
            </HelpProvider>
        </ThemeProvider>
    </UIProvider>
);

export default AppProviders;
