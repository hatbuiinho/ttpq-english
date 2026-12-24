"""Đọc từ và câu mẫu của khóa Kinh bằng Kokoro (af_heart), rồi tự nghe lại bằng wav2vec2 (nhận dạng âm vị) để chọn bản khớp phiên âm nhất.
Giọng Heart, tốc độ 0.8 cho người mới học (người dùng chốt).
Chạy sau tao_khoa.py:  python doc_am_thanh.py [id ...]   Kết quả: app/audio/wNNNN.mp3, sNNNN.mp3 và ket_qua_am_thanh.json"""
import json, os, re, sys, subprocess
import numpy as np, torch
torch.set_num_threads(int(os.environ.get('LUONG', '4')))
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, '../am_thanh'))
from ipa2k import conv_word
import kokoro_core
from kokoro_core import synth, trim, save
def cat_dau(a, b, ps):
    """Cắt từ đệm ở cuối khoảng lặng DÀI NHẤT quanh ranh giới b. Bản gốc trong kokoro_core lấy khoảng lặng cuối cùng,
    nên với st-, sp-, sk- nó nhầm chỗ ngắt hơi giữa /s/ và /t/ và cắt mất âm /s/."""
    F, H_ = 240, 48; pk = np.max(np.abs(a)) + 1e-9; lo, hi = max(0, b - 9600), min(len(a) - F, b + 2400)
    q = [20 * np.log10(np.sqrt((a[i:i + F] ** 2).mean()) / pk + 1e-9) < -45 for i in range(lo, hi, H_)]
    runs, st = [], None
    for k, x in enumerate(q + [False]):
        if x and st is None: st = k
        if not x and st is not None: runs.append((k - st, st, k)); st = None
    if not runs: return GOC(a, b, ps)
    c = lo + (max(runs)[2] - 1) * H_ + F - 120 - 240
    out = a[max(0, c):].copy(); out[:120] *= np.linspace(0, 1, 120); return out
GOC = kokoro_core.refine_cut; kokoro_core.refine_cut = cat_dau
from huggingface_hub import hf_hub_download
from transformers import Wav2Vec2ForCTC
M = 'facebook/wav2vec2-lv-60-espeak-cv-ft'
asr = Wav2Vec2ForCTC.from_pretrained(M).eval(); voc = {v: k for k, v in json.load(open(hf_hub_download(M, 'vocab.json'))).items()}
OUT = os.path.join(H, '../../app/audio'); D = json.load(open(os.path.join(H, 'am_thanh.json')))
SH, NS = map(int, os.environ.get('NHOM', '0/1').split('/'))   # NHOM=k/n: chỉ làm nhóm k trong n nhóm (chạy song song)
RES = os.path.join(H, f'ket_qua_am_thanh.{SH}.json' if NS > 1 else 'ket_qua_am_thanh.json'); res = json.load(open(RES)) if os.path.exists(RES) else {}
# gom các âm gần nhau để so sánh (không phân biệt biến thể Mỹ bình thường)
SAME = [('ʃənts', 'ʃəns'), ('a', 'ɑ'), ('ɜː', 'ɚ'), ('ɝ', 'ɚ'), ('əɹ', 'ɚ'), ('əl', 'l'), ('ən', 'n'), ('eɪ', 'e'), ('oʊ', 'o'), ('ɔː', 'ɑ'), ('ɔ', 'ɑ'), ('ɒ', 'ɑ'), ('ɐ', 'ʌ'), ('ə', 'ʌ'), ('ᵻ', 'ɪ'), ('ɾ', 't'), ('ʔ', 't'), ('r', 'ɹ'), ('ɡ', 'g'), ('ɛ', 'e'), ('ː', ''), ('ˈ', ''), ('ˌ', ''), ('ʌ', 'ɪ'), ('u', 'ʊ'), ('i', 'ɪ'), ('ɚ', 'ɹ'), ('ɹɹ', 'ɹ'), ('nn', 'n')]
def norm(s):
    s = re.sub(r'[\s/.,:-]', '', s)
    for a, b in SAME: s = s.replace(a, b)
    return s
def hear(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ar', '16000', '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32); a = np.pad((a - a.mean()) / (a.std() + 1e-7), 4000)
    with torch.no_grad(): ids = asr(torch.tensor(a)[None]).logits[0].argmax(-1).tolist()
    return ''.join(voc[i] for k, i in enumerate(ids) if (k == 0 or i != ids[k - 1]) and not voc[i].startswith('<'))
def per(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1] / max(1, len(a))
V = set('AIOWYiuæɑəɛɜɪʊʌɔ')
def stress(p, on=True):
    k = conv_word(p)
    return k if not on or 'ˈ' in k else re.sub(r'([AIOWYiuæɑəɛɜɪʊʌɔ])', r'ˈ\1', k, count=1)
WEAK = {'ʌv', 'əv', 'ðə', 'tə', 'ɪn', 'ənd', 'ɑːn'}
TOC_DO = .8; GIONG = 'af_heart'
# Câu: dùng âm vị gốc của Kokoro (misaki) để đọc tự nhiên, từ nhỏ đọc nhẹ; từ nào lệch phiên âm trên thẻ thì đọc theo thẻ.
from misaki import en
LEX = en.Lexicon(british=False); CTX = en.TokenContext()
RIENG = {'be': 'bi', 'by': 'bI', 'the': None, 'to': None, 'can': None, 'a': 'ɐ', 'an': 'ɐn', 'in': 'ɪn', 'for': 'fɔɹ', 'before': 'bɪfˈɔɹ', 'below': 'bɪlˈO', 'cannot': 'kˈænɑt', 'and': 'ænd', 'of': 'ʌv'}
tron = lambda z: re.sub('[ˈˌ]', '', z).replace('ɾ', 't').replace('ᵊ', 'ə').replace('ᵻ', 'ɪ').replace('ɐ', 'ə')
def am(word, ipa):
    w = word.lower(); card = conv_word(ipa)
    if w in RIENG: return RIENG[w] or card
    m = LEX.get_word(w, 'NN', None, CTX)[0] or LEX.get_word(w, 'VB', None, CTX)[0]
    if m and (tron(m) == tron(card) or not re.search('[ˈˌ]', ipa)): return m
    return stress(ipa)
def make(key, ps, want, khac=None):
    """Thử vài cách mở đầu/kết thúc, cùng giọng và tốc độ; giữ bản máy nghe khớp phiên âm nhất."""
    best = None; tmp = os.path.join(H, f'_{key}.mp3')
    CACH = [(ps, '.', ''), (ps, '.', 'sˈA. '), (ps, '', ''), (ps, '!', ''), (ps, '.', 'nˈW. ')]
    if key[0] == 'w':                                 # từ còn nghi sai: thử thêm từ đệm và âm vị gốc của Kokoro
        CACH += [(q, e, d) for q in dict.fromkeys([khac or ps, ps]) for e in '.,' for d in ('', 'sˈA. ', 'nˈW. ', 'wˈʌn. ', 'ɡˈʊd. ')]
    for n, (q, end, dem) in enumerate(CACH):
        if n >= 5 and best[0] < .2: break
        save(trim(synth(q + end, TOC_DO, GIONG, dem)), tmp); h = hear(tmp); e = per(norm(want), norm(h))
        if best is None or e < best[0] - 1e-6:
            best = (e, end, dem, h, q); os.replace(tmp, os.path.join(OUT, key + '.mp3'))
        if e == 0: break
    if os.path.exists(tmp): os.remove(tmp)
    res[key] = dict(per=round(best[0], 3), voice=GIONG, speed=TOC_DO, cach=best[2] + '…' + best[1], ps=best[4], want=want, heard=best[3])
only = set(sys.argv[1:])
for i, x in D.items():
    if only and i not in only or int(i) % NS != SH: continue
    if not only and f'w{int(i):04d}' in res and (not x['sent'] or f's{int(i):04d}' in res): continue   # đã làm: chạy tiếp
    toks = x['ipa'].strip('/').split()                # rỗng: câu trong kinh cho từ dùng lại thẻ cũ, chỉ có câu
    if toks: make(f'w{int(i):04d}', ' '.join(stress(t, len(toks) == 1 or t not in WEAK) for t in toks), x['ipa'], am(x['w'], x['ipa'].strip('/')) if len(toks) == 1 else None)
    if x['sent']:
        chu = re.findall(r"[A-Za-z'’-]+", x['text']); assert len(chu) == len(x['sent']), x['text']
        ps = ' '.join(am(c, p) + (br if br != '.' else '') for c, (p, br) in zip(chu, x['sent']))
        make(f's{int(i):04d}', ps.rstrip('.,:'), ' '.join(p for p, _ in x['sent']))
    print(i, x['w'] or x['text'], flush=True)
    json.dump(res, open(RES, 'w'), ensure_ascii=False, indent=0)
