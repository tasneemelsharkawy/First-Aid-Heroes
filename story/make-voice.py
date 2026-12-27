"""Records every line of story.json with Kokoro, a free natural-sounding voice (Apache 2.0), and saves them in voice.json.
Only needed when the story changes; the game itself just plays voice.json. (Windows, because to-mp3.ps1 makes the MP3 files.)

  pip install kokoro-onnx
  download kokoro-v1.0.onnx and voices-v1.0.bin from https://github.com/thewh1teagle/kokoro-onnx/releases
  python make-voice.py <folder with the two files>                        everybody
  python make-voice.py <folder with the two files> <new folder> "Titi Sherry"     only one person, after changing the voice in CAST
"""
import base64, json, re, subprocess, sys, tempfile, wave
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np

HERE = Path(__file__).parent
RATE = 24000
# voice (or a mix of two), accent, reading speed, playback speed (a little faster makes a younger voice)
CAST = {
    'Narrator':  dict(voice='af_heart', lang='en-us', speed=0.92, play=1.0),
    'Fatota':    dict(voice='am_puck', lang='en-us', speed=0.90, play=1.0),
    'Titi Sherry': dict(voice='af_bella', lang='en-us', speed=0.80, play=1.2),
    'Bakkar':      dict(voice=('am_fenrir', 'af_heart', 0.6), lang='en-us', speed=0.78, play=1.22),
    'Snohy':      dict(voice=('am_puck', 'af_bella', 0.7), lang='en-us', speed=0.78, play=1.24),
}
SAY = {'Fatota': 'Fa-toota', 'Titi': 'Teetee', 'Bakkar': 'Buckaar', 'Snohy': 'Senuhi'}   # how the names sound
DIGITS = {'1': 'one', '2': 'two', '3': 'three', '9': 'nine'}


def jobs(story):
    out = []
    for m in story['missions']:
        out.append((f"{m['id']}-title", 'Narrator', f"Mission {m['number']}. {m['title']}" if m.get('number') else m['title']))
        for i, l in enumerate(m['lines']):
            if l['who'] == 'All':
                out += [(f"{m['id']}-{i}-{w}", w, l['text']) for w in ('Titi Sherry', 'Bakkar', 'Snohy')]
            else:
                out.append((f"{m['id']}-{i}", l['who'], l['text']))
    out += [(f'quiz-{i}', 'Fatota', f"{q['ask']} {'. '.join(q['options'])}.") for i, q in enumerate(story['quiz'])]
    out += [(f'reply-{k}', 'Fatota', v) for k, v in story['replies'].items()]
    return out


def spoken(word):
    """123 is read one by one; words in capitals are read as words."""
    word = re.sub('|'.join(SAY), lambda x: SAY[x[0]], word)
    word = re.sub(r'\d{3}', lambda x: ' '.join(DIGITS[c] for c in x[0]), word)
    return re.sub(r'\b[A-Z]{2,}\b', lambda x: x[0] if x[0] == 'CPR' else x[0].lower(), word)


def word_times(x, words, weight):
    """When does each word start? The pauses in the sound are matched to the . , ! ? : in the text; words in between share the time by length."""
    n = RATE // 100
    loud = np.array([np.sqrt((x[i:i + n] ** 2).mean()) for i in range(0, len(x) - n, n)]) > 0.012
    on = np.flatnonzero(loud)
    first, last = on[0] / 100, (on[-1] + 1) / 100
    gaps = [(on[i + 1] - on[i], on[i] / 100, on[i + 1] / 100) for i in range(len(on) - 1) if on[i + 1] - on[i] > 9]
    marks = [i for i, w in enumerate(words[:-1]) if re.search(r'[.,!?:]\W*$', w)]
    total = sum(weight); at = np.cumsum([0] + weight) / total * (last - first) + first
    parts, start_word, start_time = [], 0, first
    for m in marks:                       # the pause closest to where we expect it
        near = [g for g in gaps if g[1] > start_time and abs(g[1] - at[m + 1]) < 0.9]
        if not near: continue
        g = max(near, key=lambda q: q[0] / 100 - abs(q[1] - at[m + 1]) * 0.5)
        parts.append((start_word, m + 1, start_time, g[1])); start_word, start_time = m + 1, g[2]
    parts.append((start_word, len(words), start_time, last))
    times = []
    for a, b, t0, t1 in parts:
        c = np.cumsum([0] + weight[a:b]) / sum(weight[a:b])
        times += [round(float(t0 + (t1 - t0) * k), 2) for k in c[:-1]]
    return times


def record(args):
    model, part, folder = args
    import onnxruntime as ort
    from kokoro_onnx import Kokoro
    opt = ort.SessionOptions(); opt.intra_op_num_threads = 3
    k = Kokoro.from_session(ort.InferenceSession(str(model / 'kokoro-v1.0.onnx'), opt, providers=['CPUExecutionProvider']), str(model / 'voices-v1.0.bin'))
    done = {}
    for key, who, text in part:
        c, v = CAST[who], CAST[who]['voice']
        if isinstance(v, tuple): v = k.get_voice_style(v[0]) * (1 - v[2]) + k.get_voice_style(v[1]) * v[2]
        words = text.split()
        x, _ = k.create(' '.join(map(spoken, words)), voice=v, speed=c['speed'], lang=c['lang'])
        on = np.flatnonzero(np.abs(x) > 0.01)
        x = x[max(0, on[0] - RATE // 12): on[-1] + RATE // 5]
        x = x * min(0.95 / np.abs(x).max(), 0.115 / np.sqrt((x[np.abs(x) > 0.02] ** 2).mean()))      # everyone equally loud
        weight = [max(2, len(k.tokenizer.phonemize(spoken(w), c['lang']))) for w in words]
        with wave.open(f'{folder}/{key}.wav', 'wb') as f:
            f.setnchannels(1); f.setsampwidth(2); f.setframerate(RATE); f.writeframes((x * 32767).astype('<i2').tobytes())
        done[key] = dict(speed=c['play'], words=word_times(x, words, weight))
    return done


if __name__ == '__main__':
    model = Path(sys.argv[1]).resolve()
    folder = sys.argv[2] if len(sys.argv) > 2 else tempfile.mkdtemp()
    Path(folder).mkdir(exist_ok=True)
    todo = jobs(json.loads((HERE / 'story.json').read_text(encoding='utf8')))
    old = json.loads((HERE / 'voice.json').read_text(encoding='utf8')) if len(sys.argv) > 3 else {}
    if old: everything, todo = todo, [j for j in todo if j[1] == sys.argv[3]]
    else: everything = todo
    out = {}
    with ProcessPoolExecutor(4) as pool:
        for r in pool.map(record, [(model, todo[i::4], folder) for i in range(4)]): out.update(r)
    subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', str(HERE / 'to-mp3.ps1'), str(Path(folder).resolve())], check=True)
    for key in out: out[key]['mp3'] = base64.b64encode(Path(folder, key + '.mp3').read_bytes()).decode()
    old.update(out)
    (HERE / 'voice.json').write_text(json.dumps({key: old[key] for key, _, _ in everything}, separators=(',', ':')), encoding='utf8')
    print(len(out), 'lines recorded,', (HERE / 'voice.json').stat().st_size // 1024, 'KB')
