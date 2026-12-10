import re,json,os,unicodedata,collections
def norm(s): return ''.join(c for c in unicodedata.normalize('NFD',s.lower()) if unicodedata.category(c)!='Mn').strip()
rows=json.load(open('rows.json'))
MAP={'G':'GOL','Z':'ZAG','LD':'LD','LE':'LE','V':'VOL','M':'MEI','A':'FWD','L':'LAT'}
out={}; stat=collections.Counter(); unmatched=collections.defaultdict(list)
for f in sorted(os.listdir('clubs')):
    slug=f[:-4]; txt=open('clubs/'+f).read()
    pos={}; nome={}
    for m in re.finditer(r'\|\s*c(\d+)_j(\d+)_(pos|nome)\s*=\s*([^\n]*)',txt):
        key=m.group(1)+'_'+m.group(2); (pos if m.group(3)=='pos' else nome)[key]=m.group(4).strip()
    if not nome: continue
    club='bra/'+slug; mine=[r for r in rows if r['club']==club and r['kind']=='s']
    for k,n in nome.items():
        code=MAP.get(pos.get(k,'').strip().upper())
        if not code: continue
        n=re.sub(r'<ref.*?(</ref>|/>)','',n)
        names=[]
        for t in re.findall(r'title="([^"]+)"',n): names.append(t)
        for t in re.findall(r'\{\{\s*(?:Tooltip|Abbr|Nowrap)\s*\|([^}]*)\}\}',n,re.I): names+= [x for x in t.split('|') if x.strip()]
        for tg,lb in re.findall(r'\[\[([^\]|]+)(?:\|([^\]]+))?\]\]',n): names+=[re.sub(r'\s*\(.*?\)','',tg)]+([lb] if lb else [])
        plain=re.sub(r'<[^>]+>|\{\{[^}]*\}\}|\[\[[^\]]*\]\]','',n).strip(" '|")
        if plain: names.append(plain)
        names=[re.sub(r'<[^>]+>','',x).strip() for x in names if x.strip()]
        if not names: continue
        label=names[-1]; target=names[0]
        cands=[r for r in mine if norm(r['name']) in {norm(x) for x in names}]
        if not cands:
            for x in names:
                c=[r for r in mine if norm(x) in norm(r['name']) or norm(r['name']) in norm(x)]
                if len(c)==1: cands=c; break
        if len(cands)==1:
            r=cands[0]; out[f"{r['name']}|{r['country']}|{2026-int(r['age'])}"]=code; stat['ok']+=1
        else: stat['sem' if not cands else 'ambig']+=1; unmatched[slug].append(label.strip())
print(stat)
for k,v in unmatched.items(): print(k,v[:12])
json.dump(out,open('squads.json','w'),ensure_ascii=False)
