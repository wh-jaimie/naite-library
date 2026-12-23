# -*- coding: utf-8 -*-
"""'집에 이 책 있나요?'(내 책장)에서 한 번에 넣는 노부영 세트 묶음 → docs/book-sets.json
세트 구성은 docs/domestic.html 의 SETS(build_shop_page.py 결과)를 그대로 씀. 세트가 바뀌면 다시 실행.
실행: PYTHONIOENCODING=utf-8 python build_own_sets.py"""
import json, re, os
R = os.path.dirname(os.path.abspath(__file__))


def key(t):  # reading-log.js bkey()와 같은 규칙
    t = re.sub(r'^\s*the\s+', '', str(t or '').lower().replace('&', 'and'))
    return re.sub(r'[^0-9a-z가-힣]', '', t)[:80]


s = open(os.path.join(R, 'docs', 'domestic.html'), encoding='utf-8').read()
sets, _ = json.JSONDecoder().raw_decode(s[s.index('var SETS=') + 9:])
out = [{'n': x['name'], 'b': [{'k': key(b['t']), 't': b['t'], 'c': b.get('c', '')} for b in x['books']]} for x in sets]
json.dump({'sets': out}, open(os.path.join(R, 'docs', 'book-sets.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
print([(x['n'], len(x['b'])) for x in out])
