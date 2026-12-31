"""Match each Hanzi to its reading in a course pinyin string."""
from pypinyin import pinyin,Style
import re,unicodedata as ud
from functools import lru_cache
@lru_cache(None)
def opts(c):
 forms=set(pinyin(c,style=Style.TONE,heteronym=True)[0])
 if c=='喂':forms.add('wéi')
 return forms|{''.join(x for x in ud.normalize('NFD',f) if ud.category(x)!='Mn') for f in forms}|({'yì','yí'} if c=='一' else {'bú'} if c=='不' else set())
def flat(s):return ''.join(c for c in s.lower() if c.isalpha())
def split(text,py):
 letters=re.findall('[一-鿿]',text)
 py=flat(py)
 @lru_cache(None)
 def solve(i,s):
  if i==len(letters):return [] if not s else None
  c=letters[i]
  if c=='儿' and s.startswith('r'):
   tail=solve(i+1,s[1:])
   if tail is not None:return ['r']+tail
  for form in sorted(opts(c),key=lambda v:(-len(v),v)):
   if s.startswith(form):
    tail=solve(i+1,s[len(form):])
    if tail is not None:return [form]+tail
  return None
 return solve(0,py)
