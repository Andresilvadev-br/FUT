import json,collections,os,sys
from posparse import codes
rows=json.load(open('rows.json')); m=json.load(open('matches.json')); squads=json.load(open('squads.json'))
direct=json.load(open('direct.json')) if os.path.exists('direct.json') else {}
ib={l:(json.load(open(f'ib_{l}.json')) if os.path.exists(f'ib_{l}.json') else {}) for l in ('en','pt')}
labels=json.load(open('labels.json'))
WD={q:(codes(lab,'en') or [None])[0] for q,lab in labels.items() if lab}
WD['Q679300']='VOL'  # "steering wheel": tradução automática de "volante"
WD['Q8025128']='WH'  # "wing half": na pt.wikipedia é o item de "meia"; só vale para quem o banco já põe no meio
GEN={'MID','DEF','LAT','PONTA','FWD'}
MF_VOL={'marking+tackling','marking+stamina','stamina+tackling','passing+tackling','finishing+tackling'}
def mid_first(r):
    # "Midfielder" genérico: meia central, ou volante quando as características do banco são de marcação (tendência confirmada nas fichas).
    return ['VOL','MC'] if '+'.join(sorted([r['trait1'],r['trait2']])) in MF_VOL else ['MC']
SECTOR={'GK':'GOL','CB':'DEF','FB':'DEF','MF':'MEI','FW':'ATA'}
COARSE={'GOL':'GOL','LD':'DEF','ZAG':'DEF','LE':'DEF','VOL':'MEI','MC':'MEI','MEI':'MEI','PD':'ATA','PE':'ATA','ATA':'ATA'}
YEAR=2026
stat=collections.Counter(); out={}; trans=collections.Counter(); detail={}
for r in rows:
    key=f"{r['name']}|{r['country']}|{YEAR-int(r['age'])}"
    dv=direct.get(key)
    dv=dv if dv and dv.get('pos') and dv.get('y') and abs(dv['y']-(YEAR-int(r['age'])))<=1 else None
    if key in out or (key not in m and key not in squads and not dv): continue
    v=m.get(key,{'ps':[]}); src=[]
    for lang in ('en','pt'):
        t=v.get(lang)
        if t and ib[lang].get(t): src.append((lang,codes(ib[lang][t],lang)))
    if dv: src.append(('en',codes(dv['pos'],'en')))
    src.append(('wd',[('MEI' if r['position']=='MF' else 'MID') if WD.get(q)=='WH' else WD.get(q) for q in v['ps'] if WD.get(q)]))
    best=next(((n,c) for n,c in src if c and c[0] not in GEN), None)
    # Ficha que começa pelo termo genérico do mesmo setor do banco ("Midfielder, right-back"): o genérico é a principal.
    lead=next(((n,c) for n,c in src if n in('en','pt') and c), None)
    g={'MF':'MID','FW':'FWD','CB':'DEF'}.get(r['position'])
    if lead and lead[1][0]==g and best and best[0]==lead[0]:
        best=(lead[0]+'_gen',(mid_first(r) if g=='MID' else [{'FWD':'ATA','DEF':'ZAG'}[g]])+lead[1][1:])
    # Elenco atual do clube na Wikipédia em português (Série A e B): G, Z, LD, LE, V (volante), M (meia), A (atacante).
    sq=squads.get(key)
    if sq:
        spec=next((x for n,c in src for x in c if x not in ('MID','FWD','DEF')), None)
        if sq in ('GOL','ZAG','LD','LE','VOL'): first=sq
        elif sq=='MEI': first=spec if spec in ('MC','MEI','PE','PD') else 'MEI'
        elif sq=='LAT': first=spec if spec in ('LD','LE') else ('LE' if r['side']=='L' else 'LD')
        else: first=spec if spec in ('ATA','PE','PD','MEI','PONTA') else 'ATA'
        rest=[x for n,c in src for x in c if x not in ('MID','FWD','DEF',first)]
        best=('elenco',[first]+rest)
    if not best:
        # Ficha só com o termo genérico: "Midfielder" é o meia central (volante e meia ofensivo vêm nomeados),
        # "Forward" o centroavante e "Defender" o zagueiro, desde que o banco ponha o atleta no mesmo setor.
        gen=next(((n,c) for n,c in src if n in('en','pt') and c), None)
        g={'MF':'MID','FW':'FWD','CB':'DEF','FB':'DEF'}.get(r['position'])
        if not gen or gen[1][0]!=g: stat['so_generico']+=1; continue
        first=mid_first(r) if g=='MID' else [{'FWD':'ATA'}.get(g) or ('ZAG' if r['position']=='CB' else 'LE' if r['side']=='L' else 'LD')]
        best=(gen[0]+'_gen',first+gen[1][1:])
    name,lst=best
    merged=list(lst)
    for n,c in src:
        for x in c:
            if x not in merged and x not in ('MID','FWD'): merged.append(x)
    foot=r['side']
    res=[]
    for x in merged:
        if x=='LAT': x=next((y for y in merged if y in('LD','LE')), 'LE' if foot=='L' else 'LD')
        elif x=='PONTA':
            x=next((y for y in merged if y in('PD','PE')), 'PE' if foot=='L' else 'PD')
            if not res: res.append(x); x='PD' if x=='PE' else 'PE'
        elif x=='DEF': x='LE' if r['position']=='FB' and foot=='L' else 'LD' if r['position']=='FB' else 'ZAG'
        elif x in ('MID','FWD'): continue
        if x not in res: res.append(x)
    db=r['position']
    if (db=='GK')!=(res[0]=='GOL'): stat['goleiro_diverge']+=1; continue
    # Fonte com mais de uma posição: a do mesmo setor do banco vem primeiro (ficha "lateral-direito, meia central" de quem o banco põe no meio).
    sector={'GK':'GOL','CB':'DEF','FB':'DEF','MF':'MEI','FW':'ATA'}[r['position']]
    if COARSE.get(res[0])!=sector:
        same=next((x for x in res if COARSE.get(x)==sector), None)
        if same: res=[same]+[x for x in res if x!=same]
    res=[res[0]]+[x for x in res[1:] if x!='GOL'][:3]
    ALLOW={'CB':{'ZAG','LD','LE','VOL','MC'},'FB':{'ZAG','LD','LE','VOL','MC','PD','PE'},'MF':{'ZAG','LD','LE','VOL','MC','MEI','PD','PE','ATA'},'FW':{'ATA','PD','PE','MEI','MC'},'GK':{'GOL'}}
    if res[0] not in ALLOW.get(db,set(COARSE)): stat['setor_incompativel']+=1; continue
    out[key]='/'.join(res); stat['fonte_'+name]+=1
    trans[(db,res[0])]+=1
    detail[key]=(r['club'],name)
json.dump(detail,open('detail.json','w'),ensure_ascii=False)
print(stat); print(sorted(trans.items(),key=lambda x:-x[1])[:40])
json.dump(out,open('source.json','w'),ensure_ascii=False)
