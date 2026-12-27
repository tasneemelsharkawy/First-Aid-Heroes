"""Real people instead of computer voices for the Egyptian Arabic story.

  python use-recordings.py page "Record the Arabic voices.html"     makes the recording page (record.html + the lines of the story)
  python use-recordings.py add arabic-voice-titi-sherry.json ...            puts saved recordings into voice-ar.json (Windows only)
"""
import array, base64, json, re, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).parent
PAIR = re.compile(r'\{([^|{}]*)\|([^{}]*)\}')     # {written|spoken}
read = lambda n: json.loads((HERE / n).read_text(encoding='utf8'))


def lines():
    """Every clip: its name, who says it, and the text."""
    story, ar, out = read('story.json'), read('story-ar.json'), []
    add = lambda id, who, part, text: out.append(dict(id=id, who=who, part=part, text=text))
    for m, a in zip(story['missions'], ar['missions']):
        add(f"{m['id']}-title", 'Narrator', a['title'], a.get('spoken', a['title']))
        for i, (l, text) in enumerate(zip(m['lines'], a['lines'])):
            for w in (['Titi Sherry', 'Bakkar', 'Snohy'] if l['who'] == 'All' else [l['who']]):
                add(f"{m['id']}-{i}" + (f'-{w}' if l['who'] == 'All' else ''), w, a['title'], text)
    for i, q in enumerate(ar['quiz']): add(f'quiz-{i}', 'Fatota', 'الأسئلة', f"{q['ask']} {'، '.join(q['options'])}.")
    for k, v in ar['replies'].items(): add(f'reply-{k}', 'Fatota', 'الأسئلة', v)
    return out


def word_times(wav, text):
    """When each written word starts: long words get more of the time in which somebody is really talking."""
    x = array.array('h', wav[44:]); F = 480
    loud = [(sum(v * v for v in x[i:i + F]) / F) ** .5 for i in range(0, len(x) - F, F)]
    limit = max(loud) * .06
    talk = [i for i, v in enumerate(loud) if v > limit]
    words = PAIR.sub(lambda m: f"{m[2].replace(' ', '_')}", text).split()
    size = [len(re.findall(r'[^\W\d_]', w)) + 1 for w in words]
    return [round(talk[min(len(talk) - 1, sum(size[:i]) * len(talk) // sum(size))] * F / 24000, 2) for i in range(len(words))]


if sys.argv[1] == 'page':
    show = [dict(l, text=PAIR.sub(r'\2', l['text'])) for l in lines()]
    page = (HERE / 'record.html').read_text(encoding='utf8')
    Path(sys.argv[2]).write_text(page.replace('/*LINES*/[]', json.dumps(show, ensure_ascii=False).replace('<', '\\u003c')), encoding='utf8')
    print(len(show), 'lines on the page')
elif sys.argv[1] == 'add':
    text, voice, new = {l['id']: l for l in lines()}, read('voice-ar.json'), {}
    for f in sys.argv[2:]:
        saved = json.loads(Path(f).read_text(encoding='utf8'))
        for id, b in saved['takes'].items():
            if id in text and text[id]['who'] == saved['who']: new[id] = base64.b64decode(b)
        missing = [i for i, l in text.items() if l['who'] == saved['who'] and i not in saved['takes']]
        print(saved['who'], len(saved['takes']), 'recordings; missing:', missing or 'none')
    with tempfile.TemporaryDirectory() as tmp:
        for id, wav in new.items(): (Path(tmp) / f'{id}.wav').write_bytes(wav)
        subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', str(HERE / 'to-mp3.ps1'), str(Path(tmp).resolve())], check=True)
        for id, wav in new.items():
            voice[id] = dict(speed=1, words=word_times(wav, text[id]['text']), mp3=base64.b64encode((Path(tmp) / f'{id}.mp3').read_bytes()).decode())
    (HERE / 'voice-ar.json').write_text(json.dumps(voice, separators=(',', ':')), encoding='utf8')
    print(len(new), 'clips are now real voices')
