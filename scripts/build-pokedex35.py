"""Merge parsed PTA3.5 entries into pokedex.min.json and pta-game-data.min.json.

Usage: python scripts/build-pokedex35.py entries.json
- Species in the 3.5 book replace their PTA3 entry. Names the app already uses are kept, so saved Pokemon still match.
- Species the 3.5 book does not have (legendaries/mythicals) are kept and marked "ruleset": "PTA3".
- Mega forms are kept from PTA3 data (they return in PHB2, due 2027) and marked the same way.
"""
import json, re, sys
from datetime import date

RENAME = {'Meowth (Tropical)': 'Meowth (Tropical Climate)', 'Persian (Tropical)': 'Persian (Tropical Climate)',
 'Darmanitan (Zen Mode)': 'Darmanitan Zen Mode', 'Darmanitan (Icy Mountain Zen)': 'Darmanitan (Icy Mountain) Zen Mode',
 'Lilligant (High Mountains)': 'Lilligant (High Mountain)', 'Wishiwashi (Single)': 'Wishiwashi (Single form)',
 'Wishiwashi (School)': 'Wishiwashi (School form)', 'Eiscue (Ice Face)': 'Eiscue'}
WEIGHT = {'Feather': 'Featherweight', 'Super': 'Superweight'}
PREFER_PAGE = {'Cubone': 163}      # printed twice with different stats; its own Ground-type section wins over the Fire section
MISSED = {'Struggle': {'range': 'Melee', 'type': 'Normal', 'category': 'Physical', 'frequency': 'At-Will', 'damage': '2d6',
                       'effect': 'Struggle has no type. After using Struggle, you lose 1d6 HP.'}}
TYPES = 'Normal|Fire|Water|Grass|Electric|Ice|Fighting|Poison|Ground|Flying|Psychic|Bug|Rock|Ghost|Dragon|Dark|Steel|Fairy'

# Player's Handbook V3.5.3: Monster Die caps on each origin's starting Pokemon (p90-98), in the order
# the groups are printed, and item changes (p172-175; prices read from the rendered page).
ORIGIN_CAPS = {
    'Academic': ['d6'], 'Artist / Entertainer': ['d6'], 'Athlete': ['d6'], 'Backpacker': ['d6'], 'Doctor': ['d6'],
    'Grunt': ['d4', 'd6'], 'Gym Trainer': ['d6', 'd8'], 'Laborer': ['d6', 'd6'], 'Rangers and Law Enforcement': ['d8'],
    'Raring to Go': ['d6'], 'Salaryperson': ['d6'], 'Service Industry': ['d6'], 'Spiritualist': ['d6', 'd6'],
    'Technician': ['d6', 'd6'], 'Trust Funded': ['d8'],
}
def cap_origin(text, caps):
    if 'Monster Die' in text: return text
    first, dot, rest = text.partition('.')
    groups = re.split(r',? (?:and )?(?=up to )', first[0].lower() + first[1:])
    lead = [g for g in groups if 'up to' not in g]; groups = [g for g in groups if 'up to' in g]
    assert len(groups) == len(caps), text
    out = ', '.join(lead + [f'{g} (Monster Die {c} or lower)' for g, c in zip(groups, caps)])
    return out[0].upper() + out[1:] + dot + rest

def apply_handbook(game):
    assert set(ORIGIN_CAPS) == set(game['origins'])
    for name, caps in ORIGIN_CAPS.items():
        game['origins'][name]['startingPokemon'] = cap_origin(game['origins'][name]['startingPokemon'], caps)
    items = game['items']
    items['Musical Instrument (Basic)'] = {'type': 'misc', 'effect': 'A basic musical instrument', 'price': 225}
    items['Musical Instrument (Bespoke)'] = {'type': 'misc', 'effect': 'A custom-made musical instrument', 'price': 2125}
    for name, before, extra in [('Cooking Kit', ' (35 lbs)', ', 16oz jars (2)'), ('Grooming Kit', ' (4 lbs)', ', compact mirror'), ('Make Up Kit', ', case (4 lbs)', ', compact mirror')]:
        effect = items[name]['effect']
        if extra not in effect:
            assert effect.endswith(before), effect
            items[name]['effect'] = effect[:-len(before)] + extra + before

def main(src):
    src = json.load(open(src, encoding='utf-8'))
    dex = json.load(open('pokedex.min.json', encoding='utf-8')); game = json.load(open('pta-game-data.min.json', encoding='utf-8'))
    old = {}
    for e in dex['pokemon']: old.setdefault(e['species'], e)
    new = {}; passive_text = {}; skill_text = {}
    for e in src['entries']:
        for t in e['_passiveText']:
            m = re.match(r'^(?:\[[^\]]*\]\s*)?([^(]+?)\s*\((.*)\)\W*$', t, re.S)
            if m: passive_text.setdefault(m[1], m[2])
        for t in e['_skillText']:
            m = re.match(r'^(?:\[[^\]]*\]\s*)?([^(]+?)\s*\(([^\d].*)\)\W*$', t, re.S)
            if m: skill_text.setdefault(m[1], m[2])
        name = e['species'].replace('\u2019', "'")
        if name == 'Nidoran': name += {213: '\u2640', 214: '\u2642'}[e['page']]
        name = RENAME.get(name, name)
        if name in new and e['page'] != PREFER_PAGE.get(name): continue
        o = {'species': name, **{k: e[k] for k in ('types', 'size', 'weight', 'monsterDie', 'stats', 'speedFt', 'skills', 'passives', 'moves', 'accuracyMods')}}
        o['weight'] = WEIGHT.get(o['weight'], o['weight'])
        prof = [p.strip() for x in e['proficiencies'] for p in re.split(r'(?<=\)) (?=[A-Z])', re.sub(r'\s*[=(]$', '', x))]
        o['proficiencies'] = prof
        for m in o['moves']:                  # a few entries repeat type and damage in the effect text
            if m['effect']: m['effect'] = re.sub(rf'^(?:{TYPES}) \d+d(?:MD|\d+)\. ', '', m['effect'])
        for k in ('biology', 'rarity'):
            if k in e: o[k] = e[k]
        prev = old.get(name)
        if prev and prev.get('megaForms'): o['megaForms'] = [{**f, 'ruleset': 'PTA3'} for f in prev['megaForms']]
        new[name] = o
    GLUED = {'Mind-reading Disable': 'Disable', 'Shield Protect': 'Protect', 'Tireless Teleport': 'Teleport',
             'Bruiser Flame Charge': 'Flame Charge', 'Kecleon Ancient Power': 'Ancient Power', 'These Play Rough': 'Play Rough'}
    fix = lambda n: GLUED.get(n) or re.split(r'\s{2,}', n)[-1]      # PTA3 parse glued stray words onto some names
    for e in dex['pokemon']:
        for m in e.get('moves', []) + [x for f in e.get('megaForms', []) for x in f.get('moves', [])]: m['name'] = fix(m['name'])
    out = []; seen = set(); legacy = []
    for e in dex['pokemon']:                  # keep the existing order
        n = e['species']
        if n in seen: continue
        seen.add(n)
        if n in new: out.append(new[n])
        elif e.get('legendary'): out.append({**e, 'ruleset': 'PTA3'}); legacy.append(n)
        else: print('dropped (no 3.5 entry):', n)
    out += [e for n, e in new.items() if n not in seen]
    today = date.today().isoformat()
    json.dump({'version': '3.5.0', 'lastUpdated': today, 'pokemon': out}, open('pokedex.min.json', 'w', encoding='utf-8', newline=''), ensure_ascii=False, separators=(',', ':'))

    book = {**src['moves'], **MISSED}
    junk = [n for n in game['moves'] if fix(n) != n]
    for n in junk: del game['moves'][n]
    game['moves'].update(book); game['moves'] = dict(sorted(game['moves'].items()))
    game['abilities'].update(passive_text); game['abilities'] = dict(sorted(game['abilities'].items()))
    for n, t in skill_text.items():
        if n not in game['pokemonSkills']: game['pokemonSkills'][n] = {'description': t[0].upper() + t[1:] + ('' if t.endswith('.') else '.'), 'shortDescription': t[0].upper() + t[1:] + ('' if t.endswith('.') else '.'), 'type': 'canonical'}
    apply_handbook(game)
    game['version'] = '3.5'; game['lastUpdated'] = today
    json.dump(game, open('pta-game-data.min.json', 'w', encoding='utf-8', newline=''), ensure_ascii=False, separators=(',', ':'))
    print(len(new), 'species from 3.5;', len(legacy), 'kept as PTA3;', len(out), 'total;', len(book), 'moves from 3.5;', 'glued move names removed:', junk)
    print('passives', len(passive_text), 'missing text:', sorted({p for e in new.values() for p in e['passives']} - set(game['abilities'])),
          'skills missing:', sorted({re.sub(r'\s*\(.*', '', s) for e in new.values() for s in e['skills']} - set(game['pokemonSkills'])))

if __name__ == '__main__': main(sys.argv[1])
