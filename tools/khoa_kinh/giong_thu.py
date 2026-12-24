"""Mẫu so sánh giọng đọc: cách đang dùng và cách đọc tự nhiên (âm vị gốc của Kokoro, tốc độ thường, không từ đệm)."""
import os, sys, re, json, shutil
H = os.path.dirname(os.path.abspath(__file__)); os.chdir(H); sys.path.insert(0, '../am_thanh')
import kokoro_core as K
from misaki import en
L = en.Lexicon(british=False)
OWN = {'sariputta': 'sˌɑɹɪpˈʊtə', 'kanda': 'kˈɑndə', 'buddha': 'bˈudə', 'to': 'tə', 'the': 'ðə', 'a': 'ɐ', 'and': 'ænd', 'of': 'ʌv', 'in': 'ɪn', 'for': 'fɔɹ'}
from ipa2k import conv_word
for l in open('ipa_rieng.txt'):                       # từ đã chốt phiên âm riêng (bow, wind, lives, tên Phạn…) thì theo phiên âm trên thẻ
    w, i = l.split(' ', 1); k = conv_word(i.strip().replace(' ', '')); OWN[w] = k if 'ˈ' in k else re.sub('([AIOWYiuæɑəɛɜɪʊʌɔ])', r'ˈ\1', k, count=1)
def ps(text):
    out = ''
    for m in re.finditer(r"[A-Za-z'-]+|[,.:;]| ", text):
        t = m.group()
        if not t[0].isalpha(): out += t; continue
        w = t.lower(); out += OWN.get(w) or L.get_word(w, 'NN', None, en.TokenContext())[0] or L.get_word(w, 'VB', None, en.TokenContext())[0]
    return out
TOC_DO = .8   # app cho người mới học: đọc chậm, rõ (người dùng chốt)
D = json.load(open('am_thanh.json'))
CAU = [1006, 1017, 1064, 1120, 1141, 1330]; TU = [1048, 1062, 1095, 1194]
G = [('af_heart', 'Heart (nữ, giọng đang dùng)'), ('af_bella', 'Bella (nữ)'), ('af_nicole', 'Nicole (nữ, nhỏ nhẹ)'), ('am_michael', 'Michael (nam)'), ('am_fenrir', 'Fenrir (nam)'), ('bf_emma', 'Emma (nữ, Anh–Anh)')]
rows = []
for i in TU + CAU:
    s = i in CAU; x = D[str(i)]; text = x['text'] if s else x['w']; key = ('s' if s else 'w') + f'{i:04d}'
    shutil.copy(f'../../app/audio/{key}.mp3', f'nghe_thu/{key}_cu.mp3'); fs = [('Bản hiện tại', f'{key}_cu.mp3')]
    p = ps(text if s else text + '.'); print(key, p, flush=True)
    for v, ten in G:
        try: K.save(K.trim(K.synth(p, TOC_DO, v)), f'nghe_thu/{key}_{v}.mp3'); fs.append((ten, f'{key}_{v}.mp3'))
        except Exception as e: print('bỏ', v, type(e).__name__, str(e)[:90])
    rows.append((text, fs))
names = []
for _, fs in rows:
    for n, _ in fs:
        if n not in names: names.append(n)
h = ''.join(f'<h3>{t}</h3><div class="g">' + ''.join(f'<button onclick="p(this,\'{f}\')">▶ {names.index(n)}. {n}</button>' for n, f in fs) + '</div>' for t, fs in rows)
import base64
b64 = lambda f: 'data:audio/mpeg;base64,' + base64.b64encode(open('nghe_thu/' + f, 'rb').read()).decode()
for _, fs in rows:
    for _, f in fs: h = h.replace(f"'{f}'", f"'{b64(f)}'")
open('nghe_thu/index.html', 'w').write('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Chọn giọng đọc</title><style>body{font:17px system-ui;max-width:720px;margin:auto;padding:16px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}button{font-size:15px;padding:10px;text-align:left;border:1px solid #bbb;border-radius:8px;background:#fff}button.on{background:#d9efe2}</style><h2>Chọn giọng đọc cho khóa Kinh</h2><p>Số 0 là bản hiện tại. Các số còn lại đọc theo cách mới, tốc độ 0.8 cho người mới học.</p>' + h + '<script>const a=new Audio();function p(b,f){document.querySelectorAll(".on").forEach(x=>x.classList.remove("on"));b.classList.add("on");a.src=f;a.play()}</script>')
