# Passo 6: para quem não casou no Wikidata, abre o artigo da Wikipédia em inglês com o nome do banco (redirecionamentos
# cobrem grafias sem acento) e só aceita se a ficha tiver o mesmo ano de nascimento (±1). Uso: python3 busca_direta.py [nível mínimo do clube]
import json,os,re,time,sys
from concurrent.futures import ThreadPoolExecutor
import fichas as ibraw
from posparse import field
rows=json.load(open('rows.json')); m=json.load(open('matches.json'))
cache=json.load(open('direct.json')) if os.path.exists('direct.json') else {}
lv=json.load(open('levels.json')) if os.path.exists('levels.json') else {}
MIN=int(sys.argv[1]) if len(sys.argv)>1 else 0
todo={}
for r in sorted(rows,key=lambda r:-lv.get(r['club'],0)):
    if lv.get(r['club'],0)<MIN or r['kind']!='s': continue
    k=f"{r['name']}|{r['country']}|{2026-int(r['age'])}"
    if k in m or k in cache or len(r['name'])<5 or ' ' not in r['name']: continue
    todo[k]=r['name']
print('pendentes',len(todo),flush=True)
ibraw.lang='en'
def one(item):
    k,name=item
    txt=ibraw.raw(name); time.sleep(0.2)
    if not txt or 'Infobox football biography' not in txt: return k,None
    y=re.search(r'birth[_ ]date[^\n]*?\|\s*(\d{4})\s*\|',txt)
    return k,{'y':int(y.group(1)) if y else None,'pos':field(txt,['position','positions'])}
with ThreadPoolExecutor(3) as ex:
    for i,(k,v) in enumerate(ex.map(one,todo.items())):
        cache[k]=v
        if i%500==0: json.dump(cache,open('direct.json','w'),ensure_ascii=False); print(i,flush=True)
json.dump(cache,open('direct.json','w'),ensure_ascii=False); print('fim')
