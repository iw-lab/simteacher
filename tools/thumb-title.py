#!/usr/bin/env python3
# 카드 그림에 제목·한 줄을 얹는다(2026-12-29 사용자 «왜 썸네일에 문구가 없어?» — 우리 학교 도시 키우기만 글자가 없었다).
#   python3 tools/thumb-title.py <slug> "<제목>" "<한 줄>" [--src 글자 없는 원본]   → <slug>.webp · .thumb.webp + src/data/thumbTitles.json 기록
#   python3 tools/thumb-title.py --mark <slug> "<제목>"   → 이미 글자가 있는 그림을 눈으로 보고 기록만
#   🔒 tools/img-thumbs.mjs(빌드 앞): 2026-12-28 뒤에 오른 카드는 기록된 제목이 카드 이름과 같아야 한다(이름만 바꾸고 그림을 안 고쳐도 빨강)
import sys, json, hashlib, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); D = R + '/public/images/portfolio/'; J = R + '/src/data/thumbTitles.json'
A = sys.argv[1:]; src = None
if '--src' in A: i = A.index('--src'); src = A[i + 1]; del A[i:i + 2]
def mark(slug, title):
    o = json.load(open(J)) if os.path.exists(J) else {}
    o[slug] = {'title': title, 'sha': hashlib.sha1(open(D + slug + '.webp', 'rb').read()).hexdigest()[:10]}
    open(J, 'w').write(json.dumps(dict(sorted(o.items())), ensure_ascii=False, indent=1) + '\n')
if A[0] == '--mark': mark(A[1], A[2]); sys.exit()
slug, title, line = A[:3]
FONT, IX = '/System/Library/Fonts/AppleSDGothicNeo.ttc', next(i for i in range(20) if ImageFont.truetype('/System/Library/Fonts/AppleSDGothicNeo.ttc', 20, index=i).getname() == ('Apple SD Gothic Neo', 'Heavy'))   # 다른 카드와 같은 굵은 고딕
im = Image.open(src or D + slug + '.webp').convert('RGB'); w, h = im.size; k = max(1200 / w, 750 / h); im = im.resize((round(w * k), round(h * k)), Image.LANCZOS); w, h = im.size; im = im.crop(((w - 1200) // 2, (h - 750) // 2, (w - 1200) // 2 + 1200, (h - 750) // 2 + 750))
def fit(t, top, wide):
    s = top
    while ImageFont.truetype(FONT, s, index=IX).getlength(t) > wide: s -= 2
    return ImageFont.truetype(FONT, s, index=IX)
def put(t, f, y, fill, st):
    b = f.getbbox(t, stroke_width=st); x = (1200 - (b[2] - b[0])) // 2 - b[0]; g = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(g).text((x + 3, y - b[1] + 8), t, font=f, fill=(10, 8, 30, 170), stroke_width=st, stroke_fill=(10, 8, 30, 170)); im.paste(g.filter(ImageFilter.GaussianBlur(5)), (0, 0), g.filter(ImageFilter.GaussianBlur(5)))
    ImageDraw.Draw(im).text((x, y - b[1]), t, font=f, fill=fill, stroke_width=st, stroke_fill=(24, 18, 48)); return y + b[3] - b[1]
y = put(title, fit(title, 176, 1090), 34, (255, 255, 255), 14); put(line, fit(line, 62, 1060), y + 14, (255, 214, 92), 7)
im.save(D + slug + '.webp', quality=88); im.resize((640, 400), Image.LANCZOS).save(D + slug + '.thumb.webp', quality=80); mark(slug, title); print('ok', slug)
