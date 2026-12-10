import json,glob,collections
FIFA2ISO={'GER':'DEU','NED':'NLD','POR':'PRT','SUI':'CHE','ENG':'GBR','SCO':'GBR','WAL':'GBR','NIR':'GBR','CRO':'HRV','DEN':'DNK','GRE':'GRC','URU':'URY','PAR':'PRY','CHI':'CHL','RSA':'ZAF','ALG':'DZA','ANG':'AGO','BUL':'BGR','CRC':'CRI','KSA':'SAU','UAE':'ARE','MAS':'MYS','INA':'IDN','IRI':'IRN','VIE':'VNM','PHI':'PHL','HAI':'HTI','LAT':'LVA','LIB':'LBN','SLO':'SVN','TPE':'TWN','GUA':'GTM','HON':'HND','SLV':'SLV','ZIM':'ZWE','ZAM':'ZMB','TAN':'TZA','TOG':'TGO','NIG':'NER','MTN':'MRT','MAD':'MDG','CGO':'COG','GAM':'GMB','GUI':'GIN','BUR':'BFA','CHA':'TCD','SUD':'SDN','OMA':'OMN','KUW':'KWT','BAH':'BHS','CUR':'CUW','ARU':'ABW','GRN':'GRD','TRI':'TTO','SKN':'KNA','VIN':'VCT','LCA':'LCA','BRB':'BRB','BER':'BMU','PUR':'PRI','NCA':'NIC','KOS':'XKX','BAN':'BGD','BHU':'BTN','NEP':'NPL','SRI':'LKA','MYA':'MMR','CAM':'KHM','MGL':'MNG','PLE':'PSE','YEM':'YEM','SEY':'SYC','MRI':'MUS','BOT':'BWA','LES':'LSO','SWZ':'SWZ','MWI':'MWI','EQG':'GNQ','CTA':'CAF','DRC':'COD','COD':'COD','CPV':'CPV','GBS':'GNB','SLE':'SLE','LBR':'LBR','CIV':'CIV','TCA':'TCA','VAN':'VUT','FIJ':'FJI','SOL':'SLB','SAM':'WSM','TGA':'TON','NZL':'NZL','ISV':'VIR','VGB':'VGB','CAY':'CYM','ASA':'ASM','GUM':'GUM','FRO':'FRO','LIE':'LIE','AND':'AND','SMR':'SMR','MLT':'MLT','CYP':'CYP','ISR':'ISR','BLR':'BLR','MDA':'MDA','GEO':'GEO','ARM':'ARM','AZE':'AZE','KAZ':'KAZ','UZB':'UZB','KGZ':'KGZ','TJK':'TJK','TKM':'TKM'}
rows=json.load(open('rows.json'))
cands=collections.defaultdict(dict)
for f in sorted(glob.glob('wd-rotulo/*.json'))+sorted(glob.glob('wd-alternativo/*.json')):
    for b in json.load(open(f)):
        n=b['n']['value']; q=b['p']['value'].rsplit('/',1)[1]
        c=cands[n].setdefault(q,{'q':q,'y':set(),'iso':set(),'en':None,'pt':None,'ps':set()})
        if 'b' in b and b['b']['value'][:4].isdigit(): c['y'].add(int(b['b']['value'][:4]))
        if b.get('c',{}).get('value'): c['iso'].update(b['c']['value'].split('|'))
        if b.get('ps',{}).get('value'): c['ps'].update(b['ps']['value'].split('|'))
        if 'en' in b: c['en']=b['en']['value']
        if 'pt' in b: c['pt']=b['pt']['value']
done=set(cands)
YEAR=2026
res={}; stat=collections.Counter()
for r in rows:
    key=f"{r['name']}|{r['country']}|{YEAR-int(r['age'])}"
    if key in res: continue
    cs=list(cands.get(r['name'],{}).values())
    if not cs: stat['sem_item']+=1; continue
    y=YEAR-int(r['age'])
    iso=FIFA2ISO.get(r['country'],r['country'])
    ok=[c for c in cs if any(abs(v-y)<=1 for v in c['y'])]
    if len(ok)>1:
        ok2=[c for c in ok if iso in c['iso']]
        if ok2: ok=ok2
    if not ok:
        nob=[c for c in cs if not c['y'] and iso in c['iso']]
        if len(nob)==1 and len(cs)==1: ok=nob
    if len(ok)!=1: stat['ambiguo' if len(ok)>1 else 'sem_ano']+=1; continue
    c=ok[0]; stat['ok']+=1
    res[key]={'q':c['q'],'en':c['en'],'pt':c['pt'],'ps':sorted(c['ps'])}
json.dump(res,open('matches.json','w'),ensure_ascii=False)
print(stat, 'com en:',sum(1 for v in res.values() if v['en']), 'com pt:',sum(1 for v in res.values() if v['pt']))
