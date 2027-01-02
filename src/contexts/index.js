// ============================================================
// CONTEXTS INDEX
// ============================================================
// Re-export all context providers and hooks

// GameDataContext
import GameDataContext, { GameDataProvider, useGameData } from './GameDataContext.jsx';
export { GameDataContext, GameDataProvider, useGameData };

// UIContext
import UIContext, { UIProvider, useUI } from './UIContext.jsx';
export { UIContext, UIProvider, useUI };

// ModalContext
import ModalContext, { ModalProvider, useModal } from './ModalContext.jsx';
export { ModalContext, ModalProvider, useModal };

// FilterContext
import FilterContext, { FilterProvider, useFilter } from './FilterContext.jsx';
export { FilterContext, FilterProvider, useFilter };

// TrainerContext
import TrainerContext, { TrainerProvider, useTrainerContext } from './TrainerContext.jsx';
export { TrainerContext, TrainerProvider, useTrainerContext };

// PokemonContext
import PokemonContext, { PokemonProvider, usePokemonContext } from './PokemonContext.jsx';
export { PokemonContext, PokemonProvider, usePokemonContext };

// DataContext
import DataContext, { DataProvider, useData } from './DataContext.jsx';
export { DataContext, DataProvider, useData };

// PokedexContext
import PokedexContext, { PokedexProvider, usePokedex } from './PokedexContext.jsx';
export { PokedexContext, PokedexProvider, usePokedex };

// ThemeContext
import ThemeContext, { ThemeProvider, useTheme } from './ThemeContext.jsx';
export { ThemeContext, ThemeProvider, useTheme };

// HelpContext
import HelpContext, { HelpProvider, useHelp } from './HelpContext.jsx';
export { HelpContext, HelpProvider, useHelp };

// ConfirmModalContext
import ConfirmModalContext, { ConfirmModalProvider, useConfirmModal } from './ConfirmModalContext.jsx';
export { ConfirmModalContext, ConfirmModalProvider, useConfirmModal };

// DetailModalContext
import DetailModalContext, { DetailModalProvider, useDetailModal } from './DetailModalContext.jsx';
export { DetailModalContext, DetailModalProvider, useDetailModal };
