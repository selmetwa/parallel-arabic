"""Expand a hand-written speaking-unit draft into the speaking source JSON.

usage: python3 -I scripts/lib/speaking-authoring.py DRAFT.txt OUT.json

Draft format (blank lines and lines starting with # are ignored):

    @roles a=<role> ; b=<role> ; learner=b
    @conversation <title>
    a: <English line> = <gloss>; <gloss>        (keyWords, from the lesson vocab)
    <word> | <word> | ...
    b: <English line> = <gloss>
    <word> | ...
    ?: <question> | <option> | *<correct option> | <option>
    @exchange
    >: <English prompt> = <gloss>; ...          (words the prompt uses)
    <word> | ...
    <: <English reply> = <gloss>; ...           (keyWords the learner should say)
    <word> | ...
    alt: <other accepted reply in Arabic> ; <another>
    @roleplay
    situation: ...
    studentRole: ...
    otherRole: ...
    goalEnglish: ...
    missions: <goal> ; <goal>
    targetWords: <gloss> ; <gloss>

Each <word> is `tashkeel / transliteration / gloss`, as in lesson-authoring.py;
a leading `!` keeps the harakat in the clean `arabic` form. A gloss list may
be empty (`= `) for a line that uses no lesson vocab. A conversation's
targetWords are all the keyWords of its lines; an exchange's are the prompt's
and reply's glosses together.
"""
import json
import re
import sys

HARAKAT = re.compile('[ً-ْٰ]')


def parse_words(line):
    words = []
    for chunk in line.split('|'):
        parts = [p.strip() for p in chunk.split('/')]
        if len(parts) != 3:
            raise ValueError(f'bad word {chunk!r} in {line!r}')
        tashkeel, translit, gloss = parts
        keep = tashkeel.startswith('!')
        tashkeel = tashkeel.lstrip('!')
        clean = tashkeel if keep else HARAKAT.sub('', tashkeel)
        words.append((clean, tashkeel, translit, gloss))
    return words


def sentence(english, words):
    return {
        'arabic': ' '.join(w[0] for w in words),
        'arabicTashkeel': ' '.join(w[1] for w in words),
        'english': english,
        'transliteration': ' '.join(w[2] for w in words),
        'wordAlignments': [{'arabic': w[0], 'english': w[3], 'transliteration': w[2]} for w in words],
    }


def glosses(text):
    return [g.strip() for g in text.split(';') if g.strip()]


def head(line):
    """'a: English = g1; g2' -> ('a', 'English', [g1, g2])"""
    tag, _, rest = line.partition(':')
    english, _, gl = rest.rpartition('=') if '=' in rest else (rest, '', '')
    return tag.strip(), english.strip(), glosses(gl)


def uniq(items):
    return list(dict.fromkeys(items))


def main(draft_path, out_path):
    lines = [l.rstrip() for l in open(draft_path, encoding='utf-8')]
    lines = [l for l in lines if l.strip() and not l.lstrip().startswith('#')]
    out = {'roles': {}, 'learnerRole': 'b', 'conversations': [], 'exchanges': [], 'roleplay': {}}
    section = None
    i = 0
    while i < len(lines):
        line = lines[i]
        if line.startswith('@'):
            section, _, rest = line[1:].partition(' ')
            if section == 'roles':
                for part in rest.split(';'):
                    key, _, value = part.partition('=')
                    key, value = key.strip(), value.strip()
                    if key == 'learner':
                        out['learnerRole'] = value
                    else:
                        out['roles'][key] = value
            elif section == 'conversation':
                out['conversations'].append({'title': rest.strip(), 'targetWords': [], 'lines': []})
            elif section == 'exchange':
                out['exchanges'].append({'alternates': [], 'keyWords': [], 'targetWords': []})
            i += 1
            continue

        if section == 'roleplay':
            key, _, value = line.partition(':')
            key, value = key.strip(), value.strip()
            out['roleplay'][key] = glosses(value) if key in ('missions', 'targetWords') else value
            i += 1
            continue

        if section == 'conversation':
            conv = out['conversations'][-1]
            if line.startswith('?:'):
                parts = [p.strip() for p in line[2:].split('|')]
                options = [p.lstrip('*').strip() for p in parts[1:]]
                correct = [k for k, p in enumerate(parts[1:]) if p.startswith('*')]
                conv['comprehension'] = {'question': parts[0], 'options': options, 'correctIndex': correct[0]}
                i += 1
                continue
            speaker, english, keys = head(line)
            item = sentence(english, parse_words(lines[i + 1]))
            conv['lines'].append({**item, 'speaker': speaker, 'keyWords': keys})
            conv['targetWords'] = uniq(conv['targetWords'] + keys)
            i += 2
            continue

        if section == 'exchange':
            ex = out['exchanges'][-1]
            if line.startswith('alt:'):
                ex['alternates'] = glosses(line[4:])
                i += 1
                continue
            tag, english, keys = head(line)
            item = sentence(english, parse_words(lines[i + 1]))
            if tag == '>':
                ex['prompt'] = item
            elif tag == '<':
                ex['reply'] = item
                ex['keyWords'] = keys
            else:
                raise ValueError(f'bad exchange line {line!r}')
            ex['targetWords'] = uniq(ex['targetWords'] + keys)
            i += 2
            continue

        raise ValueError(f'unexpected line {line!r}')

    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent='\t')
        f.write('\n')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
