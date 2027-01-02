"""PTA3.5 Pokedex: positioned-layout dump -> structured entries.

Usage:
  python scripts/extract-pokedex35-layout.py "reference material/PTA3.5Pokedex.pdf" dump.json   (~2.5 min)
  python scripts/parse-pokedex35.py dump.json entries.json                                      (seconds)

Anything that does not parse is reported, never guessed at.
The Monster Die is an inline image in the book; it is written here as "MD" ("3dMD").
"""
import json, re, sys
from collections import Counter

TYPES = ['Normal','Fire','Water','Grass','Electric','Ice','Fighting','Poison','Ground','Flying',
         'Psychic','Bug','Rock','Ghost','Dragon','Dark','Steel','Fairy']
T = '|'.join(TYPES)
# Image object ids of this PDF's inline icons.
TYPE_ICON = {'161':'Normal','521':'Grass','701':'Water','605':'Psychic','657':'Dark','179':'Electric',
 '789':'Fighting','977':'Fire','841':'Flying','1061':'Ice','649':'Bug','540':'Poison','845':'Ghost',
 '813':'Rock','693':'Ground','613':'Fairy','187':'Steel','653':'Dragon'}
MONSTER_DIE = '175'
RARITY = {'170':'common','356':'uncommon','346':'rare','364':'exceptional','371':'exceptional'}
EVO = {'202':'→','705':'→','1845':'(Water Stone)','1849':'(Fire Stone)','1865':'(Ice Stone)','4181':'(Sun Stone)',
 '4541':'(Moon Stone)','1853':'(Shiny Stone)','1857':'(Dusk Stone)','1869':'(Dawn Stone)','1661':'(Thunder Stone)',
 '1861':'(Leaf Stone)','5041':'(Day)','3087':'(Night)','2255':'♀','2739':'♂','837':'(Special)'}
COLS = [(34, 312), (312, 640), (640, 925), (925, 1190)]
FIRST_ENTRY_PAGE = 11
APPENDIX_PAGE = 291

def column_lines(page, lo, hi):
    lines = []
    for x0, top, x1, text, font, size in sorted((w for w in page['words'] if lo <= w[0] < hi and 26 < w[1] < 765), key=lambda w: w[1]):
        if 'ExtraBold' in font and size < 13 and page['page'] < APPENDIX_PAGE or size in (7.1, 7.5, 5.2): continue   # rotated side labels
        for ln in lines[-3:]:
            if abs(ln['top'] - top) < (6 if size == 14 else 4): break
        else:
            ln = {'top': top, 'items': []}; lines.append(ln)
        ln['items'].append((x0, x1, text, 'H' if size == 14 and 'Bold' in font else 'B' if 'Bold' in font else 'r'))
    for x0, top, x1, bot, _, oid in page['images']:
        if not (lo - 2 <= x0 < hi) or bot - top > 25: continue
        kind = ('T', TYPE_ICON[oid]) if oid in TYPE_ICON else ('M', 'MD') if oid == MONSTER_DIE else ('E', EVO[oid]) if oid in EVO \
            else ('R', RARITY[oid]) if oid in RARITY else ('I', '')   # decorative, but it can start a line
        if not lines: continue
        cy = (top + bot) / 2 - 5
        ln = min(lines, key=lambda l: abs(l['top'] - cy))
        if abs(ln['top'] - cy) < 8: ln['items'].append((x0, x1, kind[1], kind[0]))
    lines.sort(key=lambda l: l['top'])
    for ln in lines: ln['items'].sort()
    return lines

def tokens(pages):
    for p in pages:
        if p['page'] < FIRST_ENTRY_PAGE: continue
        for lo, hi in COLS:
            for ln in column_lines(p, lo, hi):
                left = {34: 36, 312: 318, 640: 648, 925: 930}[lo]
                if ln['items'] and ln['items'][0][0] > left + 7: yield (p['page'], lo >= 640), True, '¶', 'P'   # indented: new paragraph
                for j, it in enumerate(i for i in ln['items'] if i[3] != 'I'): yield (p['page'], lo >= 640), j == 0, it[2], it[3]

def clean(s):
    s = s.replace('¶', ' ').replace('’', "'").replace('‘', "'").replace('“', '"').replace('”', '"')
    s = re.sub(r'\[\[(%s)\]\]\s*\1\b' % T, r'\1', s)
    s = re.sub(r'\b(%s)\s*\[\[\1\]\]' % T, r'\1', s)
    s = re.sub(r'\[\[(%s)\]\]' % T, r'\1', s)
    s = re.sub(r'(\d)\s*d\s*MD\b', r'\1dMD', s)
    s = re.sub(r'(?<=: )([A-Z][a-z]+) \d/day (?=\d+d)', r'\1 ', s)   # misprint: frequency repeated before the power
    s = re.sub(r'(\d+d(?:MD|\d+))(?=[A-Za-z])', r'\1 ', s)
    s = re.sub(r'\s+([,.;:)\]▲▼])', r'\1', s); s = re.sub(r'([(\[])\s+', r'\1', s)
    s = re.sub(r'(?<=[A-Za-z])- (?=[A-Za-z])', '-', s)           # hyphen at a line break
    return re.sub(r'\s+', ' ', s).strip()

RANGE = r'(?:Melee(?:\s*\([^)]*\))?|Self|(?:Ranged|Field|Area)\s*(?:\([^)]*\))?)'
DMG = r'(?:\d+d(?:MD|\d+)(?:\s*\+\s*\d+)?|\d+)'
FREQ = r'(At-Will|\d+/day|X/day)'
ATTACK = re.compile(rf'^{FREQ}\s+(Physical|Special|Variable)\s+({RANGE})\s*(?:Attack)?\s*:?\s*({T}|\[Variable\])(?:\s+({DMG})\b\.?|\s*\.)\s*(.*)$', re.S)
EFFECT = re.compile(rf'^{FREQ}\s+(?:({RANGE})\s+)?({T})\s+(?:({RANGE})\s+)?(Effect|Style)\b[.:]?\s*(.*)$', re.S)

def split_top(s):
    out, depth, cur = [], 0, ''
    for ch in s:
        depth += ch in '(['; depth -= ch in ')]'
        if ch == ',' and depth <= 0: out.append(cur); cur = ''; depth = 0
        else: cur += ch
    return [x.strip(' .') for x in out + [cur] if x.strip(' .')]

def parse_move(name, body, err):
    body = clean(body); name = clean(name).strip(' -')
    m = ATTACK.match(body)
    if m:
        f, cat, rng, typ, dmg, eff = m.groups()
        if cat == 'Variable': cat, eff = 'Special', '[Physical or Special] ' + eff
        if typ == '[Variable]': typ, eff = 'Normal', '[Variable type] ' + eff
        return dict(name=name, range=re.sub(r'\s+\(', '(', rng), type=typ, category=cat, frequency=f, damage=dmg.replace(' ', '') if dmg else None, effect=eff or None)
    m = EFFECT.match(body)
    if m:
        f, r1, typ, r2, kind, eff = m.groups()
        return dict(name=name, range=re.sub(r'\s+\(', '(', r1 or r2 or 'Self'), type=typ, category='Style' if kind == 'Style' else 'Status', frequency=f, damage=None, effect=eff or None)
    err(f'move "{name}": {body[:110]}')

def parse_entry(e, problems):
    toks = e['toks']; err = lambda m: problems.append(f"p{e['page']} {e['species']}: {m}")
    text = ''; marks = []; run = None
    for first, t, k in toks:
        if k == 'R': continue
        s = f'[[{t}]]' if k == 'T' else t
        if k == 'B':
            if run is None: run = len(text)
        elif run is not None and k not in 'TM': marks.append((run, len(text))); run = None
        elif run is not None: marks.append((run, len(text))); run = None
        text += s + ' '
    # "Male <stats> Female <stats>" blocks: the plain entry is the male, a "(Female)" one is added later
    gm = re.search(r'\bMale\s+¶?\s*(Hit\s*Points:.*?)\bFemale\s+¶?\s*(Hit\s*Points:.*?)(?=Skills:)', text, re.S)
    female_text = gm.group(2) if gm else None
    def sec(label, stops):
        m = re.search(label, text)
        if not m: return None, None
        end = min([x.start() for x in (re.search(s, text[m.end():]) for s in stops) if x] or [len(text) - m.end()])
        return m.end(), m.end() + end
    def num(rx):
        m = re.search(rx, text); return int(m.group(1)) if m else None
    o = {'species': e['species']}
    h = clean(text[:400])
    m = re.match(rf'^.*?\b((?:{T})(?:\s*/\s*(?:{T}))?)\b[^(]*?-?\s*\b(Tiny|Small|Medium|Large|Huge|Gigantic|[A-Z][\w-]*)\s*\(Size\)\s*,?\s*([A-Z][\w-]*)\s*\(Weight\)', h)
    if m: o['types'] = re.split(r'\s*/\s*', m.group(1)); o['size'], o['weight'] = m.group(2), m.group(3)
    else: err('type/size line: ' + h[:120])
    md = re.search(r'MD\s*[-–]?\s*(d\d+)', h) or re.search(r'^\W*-\s*(d\d+)', h)
    if md: o['monsterDie'] = md.group(1)
    else: err('no Monster Die')
    st = {'hp': num(r'Hit\s*Points:\s*(\d+)'), 'atk': num(r'(?<!Special )Attack:\s*(\d+)'), 'def': num(r'(?<!Special )Defense:\s*(\d+)'),
          'satk': num(r'Special\s+Attack:\s*(\d+)'), 'sdef': num(r'Special\s+Defense:\s*(\d+)'), 'spd': num(r'Speed:\s*(\d+)')}
    o['stats'] = st
    if female_text:
        fm = lambda rx: int(re.search(rx, female_text).group(1))
        o['_female'] = {'hp': fm(r'Points:\s*(\d+)'), 'atk': fm(r'(?<!Special )Attack:\s*(\d+)'), 'def': fm(r'(?<!Special )Defense:\s*(\d+)'),
                        'satk': fm(r'Special\s+Attack:\s*(\d+)'), 'sdef': fm(r'Special\s+Defense:\s*(\d+)'), 'spd': fm(r'Speed:\s*(\d+)')}
    for k, v in st.items():
        if v is None: err(f'missing stat {k}')
    o['speedFt'] = num(r'Speed:\s*\d+\s*\(\s*(\d+)')
    if st['spd'] is not None and o['speedFt'] != st['spd'] * 5: err(f"speed {st['spd']} vs {o['speedFt']}ft")
    LAB = [r'Skills:', r'Passives?:', r'Moves\s*\(', r'Proficienc(?:y|ies):', r'Biology:', r'Evolution:']
    a, b = sec(LAB[0], LAB[1:]); skills = [x.replace('*', '') for x in split_top(clean(text[a:b]))] if a else []
    if not skills: err('no skills')
    skills = [x for x in skills if x != 'None']
    o['skills'] = [re.sub(r'\s*\((?!\d).*$', '', s) for s in skills]; o['_skillText'] = skills
    a, b = sec(LAB[1], LAB[2:]); pas = [x.replace('*', '') for x in split_top(clean(text[a:b]))] if a else []
    if not pas: err('no passives')
    o['passives'] = [re.sub(r'\s*\(.*$', '', s, flags=re.S).strip() for s in pas]; o['_passiveText'] = pas
    m = re.search(r'Moves\s*\(\s*Attack\s*([+\d/ -]+?)\s*,?\s*Special\s*Attack\s*([+\d/ -]+?)\s*,?\s*Effect\s*([+\d/ -]+?)\s*\)', text)
    if m:
        o['_acc'] = {k: [int(x) for x in re.findall(r'-?\d+', g)] for k, g in zip(('atk', 'satk', 'eff'), m.groups())}   # "+7/+1": one per form
        o['accuracyMods'] = {k: v[0] for k, v in o['_acc'].items()}
    else: err('no accuracy line')
    o['moves'] = []
    if m:
        endm = re.search(r'Proficienc(?:y|ies):|Biology:|Evolution:', text[m.end():]); end = m.end() + endm.start() if endm else len(text)
        heads = []
        for s, f in marks:
            if s < m.end() - 2 or s >= end: continue
            nm = clean(text[s:f])
            rest = text[f:f + 14].lstrip(' -')
            if re.match(r'(At-\s*Will|\d+\s*/\s*day|X/day)', rest): heads.append((s, f, nm))
        for i, (s, f, nm) in enumerate(heads):
            stop = heads[i + 1][0] if i + 1 < len(heads) else end
            body = re.sub(r'\[\[(?:%s)\]\]\s*$' % T, '', text[f:stop].rstrip()).lstrip(' -')
            mv = parse_move(nm, re.sub(r'^At-\s*Will', 'At-Will', body), err)
            if mv: o['moves'].append(mv)
        freq = len(re.findall(r'(?<![\w(])-\s*(?:At-\s?Will|\d/day)', text[m.end():end]))
        if freq > len(o['moves']): err(f"{freq} move headers but {len(o['moves'])} parsed")
    if not o['moves']: err('no moves')
    a, b = sec(LAB[3], [LAB[4], LAB[5], '¶'])
    raw = re.sub(r'(?<=Attack )((?:\[\[\w+\]\]\s*)+)', lambda m: '(' + ', '.join(re.findall(r'\w+', m.group(1))) + ') ', text[a:b]) if a else ''
    o['proficiencies'] = [x for part in split_top(clean(raw).split('*')[0]) for x in re.split(r'\s+/\s+', part) if x]
    if not o['proficiencies']: err('no proficiencies')
    for x in o['proficiencies']:
        if len(re.sub(r'\(.*?\)', '', x)) > 22: err('odd proficiency: ' + x[:80])
    b = re.search(r'Biology:\s*Egg Groups?\s*-\s*(.*?),?\s*(?:Egg Hatch Rate\s*-\s*(.*?),?\s*)?Diet\s*-\s*(.*?),\s*Habitat\s*-\s*(.*?)\s*(?:Evolution:\s*(.*)|¶.*|$)', text, re.S)
    if b:
        g, hatch, diet, hab, evo = [clean((x or '').lstrip(' ¶').split('¶')[0]) for x in b.groups()]
        d = re.search(r'\d+', hatch)
        o['biology'] = {'eggGroups': re.split(r'\s*/\s*', g), 'hatchDays': int(d.group()) if d else None, 'diet': diet, 'habitat': hab}
        o['_evo'] = evo[:400]
    elif 'Biology:' in text: err('biology: ' + clean(text[text.index('Biology:'):])[:160])
    return o

SHARED = ('skills', '_skillText', 'passives', '_passiveText', 'accuracyMods', '_acc', 'moves', 'proficiencies', 'biology', '_evo')
TAG = re.compile(r'^\[([\w &-]+)\]\s*')
bare = lambda t: re.sub(r'\s*\(.*$', '', TAG.sub('', t), flags=re.S).strip()
copy = lambda x: json.loads(json.dumps(x))
def expand_forms(out, problems):
    """Forms printed with one shared block, and Male/Female stat pairs."""
    res = []; i = 0
    while i < len(out):
        o = out[i]; base = o['species'].split(' (')[0]; group = [o]; j = i
        while not out[j]['moves'] and j + 1 < len(out) and out[j + 1]['species'].split(' (')[0] == base: j += 1; group.append(out[j])
        if '_female' in o:
            f = copy(o); f['species'] += ' (Female)'; f['stats'] = f['_female']; group = [o, f]
        donor = group[-1]
        for n, g in enumerate(group):
            if len(group) == 1: break
            if '_female' not in o and g is not donor and donor['moves']:
                for k in SHARED:
                    if k in donor: g[k] = copy(donor[k])
                problems[:] = [p for p in problems if not (p.startswith(f"p{g['page']} {g['species']}: no ") and 'Monster' not in p)]
            if '_acc' in g: g['accuracyMods'] = {k: v[min(n, len(v) - 1)] for k, v in g['_acc'].items()}
            form = 'Male' if g is o and '_female' in o else (re.search(r'\((.*)\)', g['species']) or [0, ''])[1]
            others = {'Male', 'Female'} if '_female' in o else {(re.search(r'\((.*)\)', x['species']) or [0, ''])[1] for x in group}
            mine = lambda t: not (TAG.match(t or '') and TAG.match(t)[1] in others and TAG.match(t)[1] != form)
            g['_passiveText'] = [t for t in g['_passiveText'] if mine(t)]; g['_skillText'] = [t for t in g['_skillText'] if mine(t)]
            g['moves'] = [m for m in g['moves'] if mine(m['effect'])]
        res += group; i = j + 1
    for o in res:
        o['passives'] = [bare(t) for t in o.get('_passiveText', [])]; o['skills'] = [bare(t) if not re.search(r'\(\d', t) else t for t in o['_skillText'] if t != 'None']
        if o['stats']['spd'] is not None: o['speedFt'] = o['stats']['spd'] * 5      # the stat is the rule; ft is derived from it
    named = {}
    for o in res:
        for t in o['_passiveText']:
            m = re.match(r'^([^(]+?)\s*\((.*)\)$', t, re.S)
            if m: named.setdefault(m[2][:45], m[1])
    for o in res:                                 # the book drops a passive's name twice; its text identifies it
        for i, t in enumerate(o['_passiveText']):
            if t.startswith('('):
                n = named.get(t[1:46])
                if n: o['_passiveText'][i] = f'{n} {t}'; o['passives'][i] = n
                else: problems.append(f"p{o['page']} {o['species']}: unnamed passive {t}")
    return res

def rarities(pages, out, problems):
    """Side labels list the page's species bottom-to-top, each followed by its rarity icon."""
    by = {p['page']: p for p in pages}; miss = 0
    for pg in sorted({o['page'] for o in out}):
        es = [o for o in out if o['page'] == pg and not o['species'].endswith('(Female)')]
        icons = lambda side: [v for _, v in sorted(((m[1] + m[3]) / 2 * (1 if side else -1), RARITY[m[5]])
                              for m in by[pg]['images'] if m[5] in RARITY and (m[0] > 1188 if side else m[0] < 32))]
        L, R = icons(False), icons(True)
        el, er = [o for o in es if not o['_right']], [o for o in es if o['_right']]
        for group, ic in ([(es, L)] if len(L) == len(es) else [(es, R)] if len(R) == len(es) else [(el, L), (er, R)]):
            if len(ic) == len(group) or len(set(ic)) == 1:
                for n, o in enumerate(group): o['rarity'] = ic[n] if len(ic) == len(group) else ic[0]
            else: miss += len(group); problems.append(f"p{pg} rarity: {len(ic)} icons for {[o['species'] for o in group]}")
    for o in out:
        if o['species'].endswith('(Female)'):
            m = next(x for x in out if x['species'] == o['species'][:-9])
            if 'rarity' in m: o['rarity'] = m['rarity']
    problems.append(f'rarity not assignable for {miss} entries (left out)')

def appendix(pages, problems):
    """Alphabetical move list (authoritative) + proficiency lists."""
    err = lambda m: problems.append('appendix ' + m)
    text = ''; spans = []; run = None
    for page, first, t, k in tokens([p for p in pages if p['page'] >= APPENDIX_PAGE]):
        if k in 'RH': t = '¶'
        if k == 'B' and run is None: run = len(text)
        elif k != 'B' and run is not None: spans.append((run, len(text))); run = None
        text += (f'[[{t}]]' if k == 'T' else t) + ' '
    heads = [(s, f) for s, f in spans if re.match(r'[ -]*(At-\s*Will|\d+\s*/\s*day)', text[f:f + 14])]
    starts = sorted([s for s, _ in heads] + [s for s, f in spans if re.search(r'List\s*$', text[s:f])])
    moves = {}
    for s, f in heads:
        nxt = next((x for x in starts if x > s), len(text))
        body = re.sub(r'(?:\[\[\w+\]\]|\s|¶)+$', '', text[f:nxt].split('¶')[0]).lstrip(' -')
        mv = parse_move(text[s:f], body, err)
        if mv and mv['name'] not in moves: moves[mv.pop('name')] = mv
    return moves

def main(src, dst):
    pages = json.load(open(src, encoding='utf-8'))
    entries = []; cur = None; prev = None
    for (page, right), first, t, k in tokens(pages):
        if k == 'H':
            if prev == 'H' and cur and not cur['toks']: cur['species'] += ('' if t in ("é",) else ' ') + t
            else: cur = {'species': t, 'page': page, 'right': right, 'toks': []}; entries.append(cur)
        elif cur and page < APPENDIX_PAGE: cur['toks'].append((first, t, k))
        if k != 'P': prev = k
    problems = []; out = []
    for e in entries:
        if len(e['species']) == 1 or e['page'] >= APPENDIX_PAGE or e['species'].startswith('Understanding'): continue
        joined = ' '.join(t for _, t, _ in e['toks'])
        if 'Hit Points:' not in joined and 'Moves' not in joined:
            problems.append(f"p{e['page']} heading without stat block: {e['species']} | {joined[:60]}"); continue
        o = parse_entry(e, problems); o['page'] = e['page']; o['_right'] = e['right']; out.append(o)
    out = expand_forms(out, problems); rarities(pages, out, problems)
    moves = appendix(pages, problems)
    for s, n in Counter(o['species'] for o in out).items():
        if n > 1: problems.append(f'duplicate species {s} x{n}')
    json.dump({'entries': out, 'moves': moves, 'problems': problems}, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(out), 'entries,', sum(len(o['moves']) for o in out), 'moves,', len(moves), 'catalogue moves,', len(problems), 'problems')
    for p in problems: print(' ', p)

if __name__ == '__main__': main(*sys.argv[1:3])
