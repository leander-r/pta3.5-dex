"""Merge the 3.5 class features and repair the PTA3 legendary entries. Run after build-pokedex35.py; safe to repeat.

Usage: python scripts/apply-features35.py features.json      (from parse-handbook35-features.py)
- Features of the 30 Handbook classes get their 3.5 text and level.
- Features 3.5 replaced stay, marked "retired", so a saved trainer who has one keeps it until they choose to update.
- The Martial Artist and Psychic classes come from the second Handbook and keep their PTA3 text.
- PTA3 legendaries: every move gets its category and, if it has none, the current effect text; names broken by the
  PDF's line breaks are rejoined when the result is a name the data already knows.
"""
import json, re, sys

key = lambda s: re.sub(r'[^a-z0-9α-ωΑ-Ω]', '', s.lower().replace('é', 'e').replace('â', 'a'))
RETIRED = 'Replaced in PTA3.5'          # must not look like "Level N": that is what grants a feature

def level(f):
    m = re.fullmatch(r'Level (\d+)', f.get('prerequisites') or '')
    return int(m[1]) if m else f.get('formerLevel')

def merge_features(game, src):
    old = game['features']; new = {}
    names = {key(n): n for n in old}
    for cls, feats in src.items():
        assert cls in game['trainerClasses'], cls
        for f in feats:
            name = names.get(key(f['name']), f['name']); prev = old.get(name)
            e = {'category': cls, 'prerequisites': f"Level {f['level']}", 'effect': f['text']}
            if not prev or prev.get('since') == '3.5': e['since'] = '3.5'
            moved = prev and (prev.get('movedFrom') or (prev['category'] if prev['category'] != cls else None))
            if moved: e['movedFrom'] = moved
            # Where the feature used to be, so existing trainers can be brought in line (src/utils/classFeatures35.js)
            was = level(prev) if prev else None
            if prev and 'previousLevel' in prev: e['previousLevel'] = prev['previousLevel']
            elif was and was != f['level']: e['previousLevel'] = was
            assert name not in new, name
            new[name] = e
    for n, f in old.items():
        if n in new: continue
        new[n] = {**f, 'prerequisites': RETIRED, 'retired': True, 'formerLevel': level(f)} if f['category'] in src else f
    game['features'] = new
    return new

# Entries whose text ran into the next Pokemon's column: (species, field, first name that isn't theirs)
SPILLED = {('Roaring Moon', 'passives'): 'Defense Curl', ('Regidrago', 'passives'): 'Amnesia', ('Diancie', 'passives'): 'Hone Claws'}
OWNER = {'Zeraora': ('passives', ['Hone Claws', 'Volt Absorb'])}      # where Diancie's spilled pair belongs; its own list was empty
FULL = {'Magic': 'Magic Bounce'}

def repair(values, known):
    """Split, rejoin and de-duplicate a list of names. Returns the names and the scraps that were dropped."""
    out = []; dropped = []
    def add(n):
        if n not in out: out.append(n)
    for v in values:
        v = re.sub(r'(?<=[a-z])- (?=[a-z])', '', v)
        for part in re.split(r',\s*|\s*(?:Passives|Skills):\s*|\s{2,}', v):
            part = FULL.get(part.strip(), part.strip())
            if not part: continue
            if part in known or re.match(r'^(Reach|Modular) \(.*\)$', part): add(part); continue
            words = re.sub(r'\s*\([^)]*\)?', ' ', part).split(); hit = False
            while words:                       # longest known names, left to right; the rest is stray text
                n = next((n for n in range(len(words), 0, -1) if ' '.join(words[:n]) in known), 0)
                if n: add(' '.join(words[:n])); hit = True
                else: dropped.append(words[0])
                words = words[max(n, 1):]
            stem = part[:-1]
            if not hit and part.endswith('-') and len(stem) > 2:
                found = [k for k in known if k.startswith(stem)]
                if len(found) == 1: add(found[0])
    return out, dropped

def repair_legacy(dex, game):
    moves = game['moves']
    skills = {re.sub(r'\s*\(.*', '', s) for p in dex['pokemon'] if p.get('ruleset') != 'PTA3' for s in p['skills']} | set(game['pokemonSkills'])
    passives = {a for p in dex['pokemon'] if p.get('ruleset') != 'PTA3' for a in p['passives']} | set(moves) | {'Protosynthesis', 'Quark Drive', 'Toxic Chain', 'Livewire', 'Magnetic Flux', 'Draconian'}
    for p in dex['pokemon']:
        if p.get('ruleset') != 'PTA3': continue
        for k, known in (('skills', skills), ('passives', passives)):
            if not p.get(k): continue
            fixed, dropped = repair(p[k], known)
            stop = SPILLED.get((p['species'], k))
            if stop in fixed: fixed = fixed[:fixed.index(stop)]
            if fixed != p[k]: print(f"{p['species']} {k}: {p[k]} -> {fixed}", f'DROPPED {dropped}' if dropped else '')
            p[k] = fixed
        field, names = OWNER.get(p['species'], (None, None))
        if field and not p.get(field): p[field] = names
        seen = set(); p['moves'] = [m for m in p['moves'] if not (m['name'] in seen or seen.add(m['name']))]
    for p in dex['pokemon']:
        for m in p['moves'] + [x for f in p.get('megaForms', []) for x in f.get('moves', [])]:
            book = moves.get(m['name'])
            if not book: continue
            if not m.get('category'): m['category'] = book['category']
            if not m.get('effect') and book.get('effect'): m['effect'] = book['effect']

def repair_catalogue(dex, game):
    kick = game['moves']['Trop Kick']; kick['effect'] = kick['effect'].removeprefix('Grass 3d8. ')
    game['abilities'].pop('Vine Whip - Ranged', None)          # a line of the move list, not an ability
    z = game['uniqueZMoves']
    if 'Lycanroc' in z:                                        # the Pokedex lists its three forms separately
        entry = z.pop('Lycanroc')
        for form in ('Day', 'Dusk', 'Night'): z[f'Lycanroc ({form})'] = entry
    # Species whose saved moves may carry a wrong category (see repairLegacyMoveCategories in dataMigration.js)
    game['legacySpecies'] = [p['species'] for p in dex['pokemon'] if p.get('ruleset') == 'PTA3']

def main(src):
    dex = json.load(open('pokedex.min.json', encoding='utf-8')); game = json.load(open('pta-game-data.min.json', encoding='utf-8'))
    f = merge_features(game, json.load(open(src, encoding='utf-8')))
    repair_legacy(dex, game)
    repair_catalogue(dex, game)
    bad = '\ufffd'
    for a, t in game['abilities'].items():
        if isinstance(t, str) and bad in t: game['abilities'][a] = t.replace(f'Flab{bad}b{bad}', 'Flabébé')
    for path, data in (('pokedex.min.json', dex), ('pta-game-data.min.json', game)):
        json.dump(data, open(path, 'w', encoding='utf-8', newline=''), ensure_ascii=False, separators=(',', ':'))
    print(len(f), 'features:', sum(x.get('since') == '3.5' for x in f.values()), 'new,', sum(x.get('retired', False) for x in f.values()), 'retired,', sum('movedFrom' in x for x in f.values()), 'moved class')
    print('moves without a category:', sum(not m.get('category') for p in dex['pokemon'] for m in p['moves']))

if __name__ == '__main__': main(sys.argv[1])
