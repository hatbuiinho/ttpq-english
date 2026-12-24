"""Tạo app/khoa-kinh.js (khóa Kinh Chánh Tinh Tấn) từ các file trong thư mục này. Không đụng tới app/data.js.
Chạy: python tao_khoa.py   (cần gói misaki, xem ../am_thanh/requirements.txt)
KHÔNG đổi thứ tự / chèn giữa danh_sach.json sau khi phát hành: id từ (1001…) là khoá của tiến độ học."""
import json, re, os, sys, collections
from misaki import en
H = os.path.dirname(os.path.abspath(__file__)); R = lambda f: open(os.path.join(H, f), encoding='utf-8').read()
pairs = lambda f, s: dict(l.split(s, 1) for l in R(f).splitlines() if l.strip())
src = open(os.path.join(H, '../../app/data.js'), encoding='utf-8').read()
OLD = json.loads(src[src.index('{'):src.rindex('}') + 1])['words']
OLDIPA = {w['w'].lower(): w['ipa'].strip('/') for w in OLD if ' ' not in w['w']}
items = json.loads(R('danh_sach.json'))['items']
FUNC, OWN = pairs('tu_chuc_nang.txt', ' '), pairs('ipa_rieng.txt', ' ')
CAPS = {c.lower(): c for c in R('trong_am.txt').split()}
NOTE, NOTE_OLD = pairs('ghi_chu.txt', '|'), pairs('ghi_chu_tu_cu.txt', '|')
EX = [l.split('|') for l in R('cau_mau.txt').splitlines() if l.strip()]
lex = en.Lexicon(british=False); err = []; report = {}

VOW = 'aeiouæɑəɛɜɪʊʌɔ'
ONS = set('p b t d k ɡ f v θ ð s z ʃ ʒ h m n l r j w tʃ dʒ pr br tr dr kr ɡr fr θr ʃr pl bl kl ɡl fl sl sp st sk sm sn sw tw kw dw spr str skr spl skw pj bj kj fj vj mj hj nj'.split())
def from_kokoro(p):
    p = re.sub('[ᵊ]', 'ə', p.replace('T', 't').replace('ɾ', 't').replace('ʔ', 't').replace('ᵻ', 'ɪ'))
    st = re.findall('[ˈˌ]?[^ˈˌ]+|[ˈˌ]', p)
    p = re.sub(r'ɜɹ', 'ɜːr', p); p = re.sub('ɜ(?!ː)', 'ɜː', p)
    p = re.sub(r'([ˈˌ])i', r'\1iː', p); p = re.sub(r'u', 'uː', p).replace('ɔ', 'ɔː').replace('ɑ', 'ɑː')
    for a, b in [('A', 'eɪ'), ('O', 'oʊ'), ('I', 'aɪ'), ('W', 'aʊ'), ('Y', 'ɔɪ'), ('ɛ', 'e'), ('ʧ', 'tʃ'), ('ʤ', 'dʒ'), ('ɹ', 'r')]: p = p.replace(a, b)
    out = p                                        # dời dấu nhấn từ trước nguyên âm về đầu âm tiết
    for m in reversed(list(re.finditer('[ˈˌ]', p))):
        i = m.start(); j = i
        while j > 0 and out[j - 1] not in VOW + 'ː': j -= 1
        cl = out[j:i]
        if j > 0:
            k = 0
            while cl[k:] and cl[k:] not in ONS: k += 1
        else: k = 0
        out = out[:j + k] + m.group() + out[j + k:i] + out[i + 1:]
    return out
def nvow(ipa): return len(re.findall(r'eɪ|aɪ|ɔɪ|oʊ|aʊ|[aeiouæɑəɜɪʊʌɔ]ː?', ipa))
def word_ipa(t):
    t = t.lower().strip("'")
    if t in report: return report[t]
    if t in OWN: s = OWN[t].replace(' ', '')
    elif t in OLDIPA: s = OLDIPA[t]
    else:
        g = lex.golds.get(t) or lex.silvers.get(t)
        if isinstance(g, dict): g = g.get('DEFAULT')
        if not g: g = lex.get_word(t, 'NN', None, en.TokenContext())[0]
        if not g: err.append('không có phiên âm: ' + t); g = ''
        s = from_kokoro(g)
        if t[:2] == 're': s = re.sub('^rə', 'rɪ', s)
        if t[:2] in ('de', 'di'): s = re.sub('^də', 'dɪ', s)
        s = s.replace('medə', 'medɪ').replace('merət', 'merɪt').replace('kʌltə', 'kʌltɪ')
    if nvow(s) == 1: s = re.sub('[ˈˌ]', '', s)
    report[t] = s; return s
TOK = re.compile(r"[A-Za-z]+(?:[-'][A-Za-z]+)*")
def is_func(ts, i):
    t = ts[i].lower()
    if t == 'still' and i and ts[i - 1].lower() in ('yet', 'grow', 'grows'): return False
    return t in FUNC and not (t == 'simply' and i == 0)
def caps(t):
    lo = t.lower()
    if lo in CAPS: c = CAPS[lo]; return c
    if nvow(word_ipa(t)) > 1: err.append('thiếu trọng âm chữ: ' + t)
    return re.sub(r"'S$", "'s", t.upper())
def build(text):
    ms = list(TOK.finditer(text)); ts = [m.group() for m in ms]; con = [not is_func(ts, i) for i in range(len(ts))]
    out, pos, ipa, ps = '', 0, [], []
    for i, m in enumerate(ms):
        out += text[pos:m.start()]; pos = m.end(); t = ts[i]; nx = ms[i + 1].start() if i + 1 < len(ms) else len(text)
        gap = text[m.end():nx]; br = re.search('[,:.]', gap)
        if not con[i]:
            out += t; p = FUNC[t.lower()]
            if t.lower() == 'the' and i + 1 < len(ts) and word_ipa(ts[i + 1]).lstrip('ˈˌ')[:1] in tuple(VOW): p = 'ði'
            ipa.append(p); ps.append((p, br.group() if br else '')); continue
        c = caps(t)
        if t[0].isupper() and c[0].islower(): c = c[0].upper() + c[1:]
        out += c; p = word_ipa(t); full = p if re.search('ˈ', p) else 'ˈ' + p
        # âm nhấn chính của cụm: từ nội dung cuối trước dấu ngắt
        last = True
        for k in range(i, len(ts) - 1):
            if re.search('[,:.]', text[ms[k].end():ms[k + 1].start()]): break
            if con[k + 1]: last = False; break
        ipa.append(full if last else full.replace('ˌ', '').replace('ˈ', 'ˌ')); ps.append((full, br.group() if br else ''))
    out += text[pos:]
    segs = []
    for a, i in ((m.group(), 1 if re.fullmatch("[A-Z]+", m.group()) else 0) for m in re.finditer(r"[A-Z]{2,}|[^A-Z]+|[A-Z]", out)):
        segs.append([a, i])
    return out, '/' + ' '.join(ipa) + '/', ps
def segs_of(text):
    """exs: tách đoạn in hoa (âm tiết nhấn) theo từng từ, dựa trên bảng trọng âm chứ không đoán từ chữ hoa."""
    ms = list(TOK.finditer(text)); ts = [m.group() for m in ms]; r = []; pos = 0
    def add(s, b):
        if not s: return
        if r and r[-1][1] == b == 0: r[-1][0] += s
        else: r.append([s, b])
    for i, m in enumerate(ms):
        add(text[pos:m.start()], 0); pos = m.end(); t = ts[i]
        if is_func(ts, i): add(t, 0); continue
        c = caps(t); a = re.search(r"[A-Z]+(?:-[A-Z]+)*", c)
        pre = c[:a.start()]
        if t[0].isupper() and pre: pre = pre[0].upper() + pre[1:]
        add(pre, 0); add(a.group(), 1); add(c[a.end():], 0)
    add(text[pos:], 0); return r

# câu mẫu phải là nguyên văn bài kinh
norm = lambda s: re.sub(r'\s+', ' ', s.replace('’', "'").lower())
VB = norm(' '.join(l.split('\t', 1)[1] for l in R('van_ban.txt').splitlines() if '\t' in l))
for e, _ in EX:
    if norm(e).rstrip('.') not in VB: err.append('không có trong kinh: ' + e)
CHON = {'right': 'Even with the right', 'still': 'The spine upright', 'kind': 'There are two kinds', 'grow': 'Allowing the mind', 'being': 'Trap beings',
        'self': 'This self is', 'meditative': 'This is the gateway', 'endeavour': 'This is the true', 'body': 'The body is imp', 'mind': 'Do not try', 'care': 'To set out', 'detail': 'Even in the small',
        'meditation': 'Cessation refers', 'path': 'Their spiritual', 'thought': 'Practitioners remain aware', 'rest': 'The legs firmly', 'enlightened': 'Reverence toward', 'steady': 'Remaining',
        'state': 'This peaceful', 'pride': 'Such reflections', 'fear': 'The craving', 'breath': 'By observing', 'deep': 'It gradually settles', 'mass': 'A mass', 'heart': 'Practitioners must engrave',
        'progress': 'Progress requires', 'truth': 'Practitioners must contemplate', 'life': 'Do not waste', 'technique': 'The highest technique', 'sutra': 'The Sutra', 'noble': 'A noble truth', 'entire': 'Practitioners become more',
        'clear': 'Travelers need', 'wander': 'Wandering thoughts begin', 'form': 'The breath connects', 'teaching': 'Who compassionately', 'past': 'A mass', 'firm': 'Giving pract', 'anchor': 'By persist',
        'Right Meditative Endeavour': 'Practitioners should begin', 'desire': 'We can let go', 'contemplate': 'We should grad', 'guide': 'As awareness', 'merit': 'Steadily', 'spiritual': 'The effort', 'remember': 'Only those'}
def pick(x):
    if x['w'] in CHON:
        r = [k for k, (e, _) in enumerate(EX) if e.startswith(CHON[x['w']])]
        if not r: err.append('CHON sai: ' + x['w'])
        else: return r[0]
    hw = [x['w'].lower()] + ([] if ' ' in x['w'] and any(x['w'].lower() in e.lower() for e, _ in EX) else x['f'])
    if ' ' in x['w'] and not any(x['w'].lower() in e.lower() for e, _ in EX):
        hw = [f for f in x['f'] if f not in ('with', 'to')] or hw
    c = [k for k, (e, _) in enumerate(EX) if any(re.search(r'\b' + re.escape(h) + r'\b', e.lower()) for h in hw)]
    if not c: err.append('không có câu mẫu: ' + x['w']); return 0
    return min(c, key=lambda k: (use[k] > 2, k))
use = collections.Counter(); words = []; first = {}; ps_out = {}; nid = 1000; less = collections.defaultdict(list)
TEN = ['Mở đầu: Chánh Mạng, Chánh Tinh Tấn', 'Lộ trình tu tập, Chỉ và Quán', 'Tư thế kiết già, Điều Thân', 'Vô thường, biết hơi thở', 'Vọng tưởng, các tâm bất thiện', 'Hơi thở chậm, ít, êm', 'An trú tâm nơi Kanda', 'Ngừa kiêu mạn, quý thời gian', 'Nghiệp, kiết sử, sự thật cuối cùng', 'Quán chiếu, công đức', 'Hạnh nguyện, sám hối']
notes = {}; CAU_CU, ex_cu = pairs('cau_tu_cu.txt', '|'), {}
for x in items:
    if x['k'] == 'old':
        less[x['lesson']].append(x['id'])
        if x['w'] in NOTE_OLD: notes[x['id']] = NOTE_OLD[x['w']]
        else: err.append('từ cũ thiếu ghi chú: ' + x['w'])
        continue
    nid += 1; k = pick(x); use[k] += 1; first.setdefault(k, nid); e, tr = EX[k]
    ex, exipa, ps = build(e); exs = segs_of(e); ex = ''.join(a for a, _ in exs)
    toks = x['w'].split()
    ip = [(FUNC.get(t.lower()) if len(toks) > 1 and t.lower() in FUNC else None) or word_ipa(t) for t in toks]
    if len(toks) == 1 and x['w'] == 'still': ip = ['stɪl']
    w = dict(id=nid, w=x['w'], ipa='/' + ' '.join(ip) + '/', pos=x['p'], mean=x['m'], ex=ex, exipa=exipa, tr=tr, exs=exs)
    if first[k] != nid: w['sa'] = first[k]          # dùng chung file âm thanh câu mẫu với thẻ này
    if x['w'] in NOTE: w['note'] = NOTE.pop(x['w'])
    words.append(w); less[x['lesson']].append(nid); ps_out[nid] = dict(w=x['w'], ipa=w['ipa'], sent=ps if first[k] == nid else None, text=e)
# 40 từ dùng lại thẻ cũ: khi học khóa này thì câu mẫu chính lấy từ kinh (câu của 1000 từ chỉ là ghi chú)
for x in items:
    if x['k'] != 'old': continue
    k = next((k for k, (e, _) in enumerate(EX) if e.startswith(CAU_CU.get(x['w'], '?'))), None)
    if k is None: err.append('từ cũ thiếu câu trong kinh: ' + x['w']); continue
    use[k] += 1; e, tr = EX[k]; ex, exipa, ps = build(e); exs = segs_of(e)
    if k not in first:                              # câu chưa có thẻ mới nào dùng: file âm thanh s2xxx (2000 + id)
        first[k] = 2000 + x['id']; ps_out[first[k]] = dict(w='', ipa='', sent=ps, text=e)
    ex_cu[x['id']] = dict(ex=''.join(a for a, _ in exs), exipa=exipa, tr=tr, exs=exs, sa=first[k])
for n in NOTE: err.append('ghi chú không khớp từ nào: ' + n)
course = dict(id='kinh', name='Kinh Chánh Tinh Tấn', lessons=[dict(name=TEN[i - 1], ids=less[i]) for i in range(1, 12)], notes=notes, ex=ex_cu)
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
if err: print('\n'.join(sorted(set(err))))
else:
    open(os.path.join(H, '../../app/khoa-kinh.js'), 'w', encoding='utf-8').write(
        '/* Khóa từ vựng Kinh Chánh Tinh Tấn. Tạo bằng tools/khoa_kinh/tao_khoa.py, không sửa tay. */\nAPP_DATA.words.push(...' + J(words) + ');\n(APP_DATA.courses ||= []).push(' + J(course) + ');\n')
    json.dump(ps_out, open(os.path.join(H, 'am_thanh.json'), 'w'), ensure_ascii=False)
print(len(words), 'thẻ;', len(use), 'câu dùng /', len(EX), '; ghi chú', sum('note' in w for w in words), '+', len(notes))
if '-v' in sys.argv:
    print(' '.join(f'{t}={p}' for t, p in sorted(report.items())))
    for w in words: print(w['id'], w['w'], w['ipa'], '|', w['ex'])
    print('CHƯA DÙNG:', [e for k, (e, _) in enumerate(EX) if k not in use])
