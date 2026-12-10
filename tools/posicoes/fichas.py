import json,os,time,sys,re,urllib.request,urllib.parse
from posparse import field
lang=sys.argv[1] if __name__=='__main__' else 'en'
UA={"User-Agent":"BRASFC-positions/1.0 (https://github.com/Andresilvadev-br/FUT; football game data check)"}
def raw(title):
    for _ in range(2):
        u=f"https://{lang}.wikipedia.org/w/index.php?"+urllib.parse.urlencode({'title':title,'action':'raw','section':0})
        for tries in range(5):
            try: txt=urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30).read().decode('utf-8','replace'); break
            except urllib.error.HTTPError as e:
                if e.code==404: return None
                w=int(e.headers.get('retry-after') or 10*(tries+1)); print('ERR',e.code,w,flush=True); time.sleep(w+1)
            except Exception as e: print('ERR',e,flush=True); time.sleep(5)
        else: return None
        m=re.match(r'\s*#(?:REDIRECT|REDIRECIONAMENTO)\s*\[\[([^\]#|]+)',txt,re.I)
        if not m: return txt
        title=m.group(1)
    return None
if __name__=='__main__':
    m=json.load(open('matches.json'))
    cache_f=f'ib_{lang}.json'
    cache=json.load(open(cache_f)) if os.path.exists(cache_f) else {}
    titles=sorted({v[lang] for v in m.values() if v.get(lang)} - set(cache))
    if len(sys.argv)>2: titles=[t for t in titles if t in set(json.load(open(sys.argv[2])))]
    print('pendentes',len(titles),flush=True)
    names=['position','positions','posição','posicao','posição_atual','posição atual'] if lang=='pt' else ['position','positions']
    from concurrent.futures import ThreadPoolExecutor
    def one(t):
        txt=raw(t); time.sleep(0.2)
        return t,(field(txt,names) if txt else None)
    with ThreadPoolExecutor(3) as ex:
        for i,(t,v) in enumerate(ex.map(one,titles)):
            cache[t]=v
            if i%500==0: json.dump(cache,open(cache_f,'w'),ensure_ascii=False); print(i,flush=True)
    json.dump(cache,open(cache_f,'w'),ensure_ascii=False); print('fim',len(cache))

