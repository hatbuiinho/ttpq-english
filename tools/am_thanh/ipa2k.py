"""Chuyển IPA (kiểu Mỹ, như trong file PowerPoint) sang ký hiệu âm của Kokoro (misaki, US)."""
import re
VOWELS = set('AIOWYiuæɑəɛɜɪʊʌᵻɔ')
# thứ tự quan trọng: chuỗi dài trước
RULES = [
    ('ɜːr', 'ɜɹ'), ('ɜr', 'ɜɹ'), ('ɝ', 'ɜɹ'), ('ɚ', 'əɹ'),
    ('eɪ', 'A'), ('aɪ', 'I'), ('aʊ', 'W'), ('ɔɪ', 'Y'), ('oʊ', 'O'), ('əʊ', 'O'),
    ('tʃ', 'ʧ'), ('dʒ', 'ʤ'),
    ('iː', 'i'), ('uː', 'u'), ('ɑː', 'ɑ'), ('ɔː', 'ɔ'), ('ɜː', 'ɜ'),
    ('e', 'ɛ'), ('r', 'ɹ'), ('g', 'ɡ'), ('ː', ''),
]
def conv_word(t):
    for a, b in RULES:
        t = t.replace(a, b)
    # dời dấu trọng âm từ đầu âm tiết về ngay trước nguyên âm
    out, pend = [], ''
    for ch in t:
        if ch in 'ˈˌ':
            pend = ch if (pend != 'ˈ') else pend
            continue
        if pend and ch in VOWELS:
            out.append(pend); pend = ''
        out.append(ch)
    return ''.join(out)
def word_ps(ipa):
    s = conv_word(ipa.strip().strip('/').strip())
    if 'ˈ' in s or 'ˌ' in s:
        return s
    return re.sub(r'([AIOWYiuæɑəɛɜɪʊʌɔ])', r'ˈ\1', s, count=1)
def sent_ps(ipa, text):
    toks = [conv_word(t) for t in ipa.strip().strip('/').split()]
    words = text.split()
    if len(words) == len(toks):
        toks = [t + (',' if w.rstrip('"\'').endswith(',') else '') for t, w in zip(toks, words)]
    end = text.rstrip()[-1:] if text.rstrip()[-1:] in '.?!' else '.'
    return ' '.join(toks) + end
