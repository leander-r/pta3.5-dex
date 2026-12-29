import { describe, it, expect } from 'vitest';
import { speciesSlug, getPokemonSprite, getMegaSprite, getPokemonDisplayImage } from '../pokemonSprite.js';

describe('speciesSlug', () => {
    it('lowercases and returns simple names unchanged', () => {
        expect(speciesSlug('Pikachu')).toBe('pikachu');
    });

    it('strips diacritics', () => {
        expect(speciesSlug('Flabébé')).toBe('flabebe');
    });

    it('converts gender symbols to -f/-m suffixes', () => {
        expect(speciesSlug('Nidoran♀')).toBe('nidoran-f');
        expect(speciesSlug('Nidoran♂')).toBe('nidoran-m');
    });

    it('removes periods, apostrophes, and percent signs', () => {
        expect(speciesSlug("Farfetch'd")).toBe('farfetchd');
        expect(speciesSlug('Mr. Mime')).toBe('mr-mime');
        expect(speciesSlug('Zygarde-10%')).toBe('zygarde-10');
    });

    it('collapses colons/whitespace/repeated hyphens and trims edge hyphens', () => {
        expect(speciesSlug('Type: Null')).toBe('type-null');
        expect(speciesSlug('-Foo--Bar-')).toBe('foo-bar');
    });

    it('returns empty string for missing species', () => {
        expect(speciesSlug(null)).toBe('');
        expect(speciesSlug(undefined)).toBe('');
        expect(speciesSlug('')).toBe('');
    });
});

describe('getPokemonSprite', () => {
    it('returns null when there is no species', () => {
        expect(getPokemonSprite({})).toBeNull();
        expect(getPokemonSprite(null)).toBeNull();
    });

    it('builds a standard gen5 sprite URL', () => {
        expect(getPokemonSprite({ species: 'Pikachu' })).toBe(
            'https://play.pokemonshowdown.com/sprites/gen5/pikachu.png'
        );
    });

    it('applies Showdown slug overrides for names that drop hyphens', () => {
        expect(getPokemonSprite({ species: 'Mr. Mime' })).toBe(
            'https://play.pokemonshowdown.com/sprites/gen5/mrmime.png'
        );
        expect(getPokemonSprite({ species: 'Porygon-Z' })).toBe(
            'https://play.pokemonshowdown.com/sprites/gen5/porygonz.png'
        );
        expect(getPokemonSprite({ species: 'Ho-Oh' })).toBe(
            'https://play.pokemonshowdown.com/sprites/gen5/hooh.png'
        );
    });

    it('appends the regional form suffix', () => {
        expect(getPokemonSprite({ species: 'Vulpix', regionalForm: 'Alolan' })).toBe(
            'https://play.pokemonshowdown.com/sprites/gen5/vulpix-alola.png'
        );
        expect(getPokemonSprite({ species: 'Meowth', regionalForm: 'galarian' })).toBe(
            'https://play.pokemonshowdown.com/sprites/gen5/meowth-galar.png'
        );
    });

    it('ignores an unrecognized regionalForm value', () => {
        expect(getPokemonSprite({ species: 'Pikachu', regionalForm: 'Nonsense' })).toBe(
            'https://play.pokemonshowdown.com/sprites/gen5/pikachu.png'
        );
    });
});

describe('getMegaSprite', () => {
    it('falls back to getPokemonSprite when there is no mega form name', () => {
        expect(getMegaSprite({ species: 'Charizard' }, null)).toBe(
            'https://play.pokemonshowdown.com/sprites/gen5/charizard.png'
        );
        expect(getMegaSprite({ species: 'Charizard' }, {})).toBe(
            'https://play.pokemonshowdown.com/sprites/gen5/charizard.png'
        );
    });

    it('builds a mega sprite slug from the form name', () => {
        expect(getMegaSprite({ species: 'Charizard' }, { name: 'Mega' })).toBe(
            'https://play.pokemonshowdown.com/sprites/gen5/charizard-mega.png'
        );
    });

    it('strips spaces and % from multi-letter mega form names', () => {
        expect(getMegaSprite({ species: 'Charizard' }, { name: 'Mega X' })).toBe(
            'https://play.pokemonshowdown.com/sprites/gen5/charizard-megax.png'
        );
        expect(getMegaSprite({ species: 'Deoxys' }, { name: 'Attack' })).toBe(
            'https://play.pokemonshowdown.com/sprites/gen5/deoxys-attack.png'
        );
    });

    it('honors baseSpeciesOverride (e.g. Zygarde-10% Complete uses Zygarde sprite base)', () => {
        expect(getMegaSprite({ species: 'Zygarde-10%' }, { name: 'Complete', baseSpeciesOverride: 'Zygarde' })).toBe(
            'https://play.pokemonshowdown.com/sprites/gen5/zygarde-complete.png'
        );
    });
});

describe('getPokemonDisplayImage', () => {
    it('prefers a custom avatar over the generated sprite', () => {
        expect(getPokemonDisplayImage({ species: 'Pikachu', avatar: 'data:image/png;base64,iVBORw0KGgo=' })).toBe(
            'data:image/png;base64,iVBORw0KGgo='
        );
    });

    it('falls back to the generated sprite when there is no avatar', () => {
        expect(getPokemonDisplayImage({ species: 'Pikachu' })).toBe(
            'https://play.pokemonshowdown.com/sprites/gen5/pikachu.png'
        );
    });

    it('returns null when there is neither avatar nor species', () => {
        expect(getPokemonDisplayImage({})).toBeNull();
    });
});
