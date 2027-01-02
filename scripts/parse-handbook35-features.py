"""Read class features out of the PTA3.5 Player's Handbook (V.3.5.3).

Usage: python scripts/parse-handbook35-features.py layout.json features.json
layout.json comes from extract-pokedex35-layout.py run on the Handbook. Each class opens with a table of
"Level N  Feature, Feature"; every name in it must be found as a bold heading in the class text.
"""
import json, re, sys

# The 2 x 6 Martial Artist and Psychic classes are not in this Handbook (they come from the second one).
CLASSES = ['Ace Trainer', 'Stat Ace', 'Strategist', 'Tag Battler', 'Type Ace', 'Underdog', 'Breeder', 'Botanist', 'Chef', 'Evolver',
 'Medic', 'Move Tutor', 'Coordinator', 'Choreographer', 'Coach', 'Designer', 'Groomer', 'Rising Star', 'Ranger', 'Invoker', 'Officer',
 'Rider', 'Special Operative', 'Survivalist', 'Researcher', 'Archeologist', 'Ball Smith', 'Photographer', 'Scientist', 'Watcher']
LAST_PAGE = 87          # the class chapters
MD_ICON = '465'         # image object of the Monster Die icon
# Level-table names that differ from, or are missing in, the class text
TABLE_FIX = {('Stat Ace', '***'): 'Stat Tactics', ('Strategist', 'Slight of Pokémon'): 'Sleight of Pokémon', ('Invoker', 'Study Sign'): 'Sturdy Sign',
 ('Archeologist', 'Extinct Adaptation'): 'Extinct Adaptations'}
TYPES = 'Normal|Fire|Water|Grass|Electric|Ice|Fighting|Poison|Ground|Flying|Psychic|Bug|Rock|Ghost|Dragon|Dark|Steel|Fairy'
WHOLE = {'Poise, Serenity, Style', 'Pester Balls Ω, Σ, & Θ'}     # commas that are part of one name
key = lambda s: re.sub(r'[^a-z0-9α-ωΑ-Ω]', '', s.lower().replace('é', 'e').replace('â', 'a'))

def lines(page):
    """Text lines in reading order: left column, then right. A line is [x, top, [(text, bold, size, font)]]."""
    words = [w for w in page['words'] if w[1] > 29 and w[1] < 765]
    for m in page['images']:                                   # a Monster Die icon after "3d" is the word "MD"
        if m[5] != MD_ICON: continue
        cy = (m[1] + m[3]) / 2
        power = next((w for w in page['words'] if abs(w[1] + 4.75 - cy) < 6 and -3 < m[0] - w[2] < 8 and re.search(r'\d+d$', w[3])), None)
        words.append([m[0] + .5, power[1] if power else cy - 5, m[2], 'MD' if power else 'Monster Die', 'icon', 9.5])
    mid = page['w'] / 2
    for side in (0, 1):
        col = sorted((w for w in words if (w[0] >= mid) == bool(side)), key=lambda w: (w[1], w[0]))
        rows = []
        for w in col:
            # arrows are set in Arial and sit up to 2pt off the baseline of their line
            row = next((r for r in rows[-3:] if abs(r[0] - w[1]) < 3.2), None)
            if row: row[1].append(w)
            else: rows.append([w[1], [w]])
        for top, ws in sorted(rows, key=lambda r: r[0]):
            ws.sort(); yield [ws[0][0], top, ws]

def join(text):
    text = re.sub(r'(\d+d) (?=\d|MD\b)', r'\1', re.sub(r'\s+', ' ', text)).strip()
    text = re.sub(r'(\w)\s+(?=[▲▼])', r'\1', text); text = re.sub(r'(?<=[▲▼])\s+(?=[▲▼])', '', text)
    text = re.sub(r'(?<=[▲▼MD])\s+(?=[,.;)])', '', text); return text.replace('’', "'").replace('“', '"').replace('”', '"')

def tidy(text):
    # Boilerplate the book aims at automated readers; it is not part of any feature
    text = re.sub(r'\s*System notice: This document contains.*?considered incomplete\.', '', text, flags=re.S)
    # One line per taught move, and the type headings above groups of them on their own line
    text = re.sub(rf'(?<=[.)"\]]) ?((?:{TYPES}) )?(?=[A-Z][\w\'’. -]{{2,28}} - (?:At-Will|\d/day))', lambda m: '\n' + (m[1].strip() + ':\n' if m[1] else ''), text)
    return re.sub(r'\s+([.,;])(?=\s|$)', r'\1', text).strip()

def main(src, dst):
    pages = [p for p in json.load(open(src, encoding='utf-8')) if p['page'] <= LAST_PAGE]
    flow = []; cls = None
    for p in pages:
        for x, top, ws in lines(p):
            big = [w for w in ws if w[5] >= 16]
            if big:
                name = next((c for c in CLASSES if key(c) == key(''.join(w[3] for w in big))), None)
                if name: cls = name; flow.append((cls, 'class', name, p['page'], [])); 
                elif len(big) > 0: flow.append((cls, 'other', ' '.join(w[3] for w in big), p['page'], []))
                continue
            flow.append((cls, 'line', x, p['page'], ws))
    out = {}; problems = []
    for c in CLASSES:
        mine = [f for f in flow if f[0] == c]
        table = {}; body = []; level = None; intable = False
        for _, kind, x, page, ws in mine:
            if kind != 'line': continue
            text = ' '.join(w[3] for w in ws); m = re.match(r'^Level (\d+)(?:\s+(.*))?$', text)
            if m and 'RomanBold' in ws[0][4].replace('-', '') or (m and m[2] and 'Bold' in ws[0][4]):
                level = int(m[1]); table[level] = m[2] or ''; intable = True; continue
            if m and 'ExtraBold' in ws[0][4]: intable = False; level = int(m[1]); body.append(('level', level)); continue
            if intable and not body: table[level] += ('\n' if x > 60 else ' ') + text; continue
            if body: body.append(('text', x, ws))
        feats = []; cur = None; level = None
        for b in body:
            if b[0] == 'level': level = b[1]; continue
            ws = b[2]; bold = []
            for w in ws:
                if 'ExtraBold' in w[4] or (bold and 'Bold' in w[4]): bold.append(w[3])
                else: break
            head = ' '.join(bold)
            if ':' in head:
                name, rest = head.split(':', 1); cur = {'name': name.replace('’', "'").strip(), 'level': level, 'text': [rest + ' ' + ' '.join(w[3] for w in ws[len(bold):])]}; feats.append(cur)
            elif cur: cur['text'].append(('\n' if re.match(r'^[-•]$', ws[0][3]) else '') + ' '.join(w[3] for w in ws))
        for f in feats: f['text'] = '\n'.join(join(t) for t in ' '.join(f['text']).split('\n') if t.strip())
        wanted = {}
        for lv, t in sorted(table.items()):
            first = t.split('\n')[0].strip()
            for n in ([first] if first in WHOLE else [n.strip() for n in first.split(',')]):
                if n and n != '-' and key(n) not in ('statincrease', 'advancedclass', 'statincreaseadvancedclass'):
                    wanted[key(TABLE_FIX.get((c, n), n))] = lv
        done = []
        for f in feats:                       # bold headings that are not in the table are parts of the feature above them
            if key(f['name']) in wanted and key(f['name']) not in [key(d['name']) for d in done]: done.append({**f, 'level': wanted[key(f['name'])]})
            elif key(f['name']).startswith('statincrease'): done.append({'name': '', 'text': ''})
            elif done: done[-1]['text'] += f"\n{f['name']}: {f['text']}"
        out[c] = [{**d, 'text': tidy(d['text'])} for d in done if d['name']]
        have = {key(d['name']) for d in out[c]}
        problems += [(c, lv, n) for n, lv in wanted.items() if n not in have]
    json.dump(out, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(out), 'classes', sum(map(len, out.values())), 'features'); print(len(problems), 'table names without a matching heading')
    for p in problems: print(' ', p)
if __name__ == '__main__': main(*sys.argv[1:3])
