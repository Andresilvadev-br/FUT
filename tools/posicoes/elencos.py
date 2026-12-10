# Passo 5: elenco atual das páginas dos clubes da Série A e B na Wikipédia em português (pasta clubs/), para squads.py.
import os,re,time,urllib.parse,urllib.request
TITLES = {
 'flamengo':'Clube de Regatas do Flamengo','palmeiras':'Sociedade Esportiva Palmeiras','corinthians':'Sport Club Corinthians Paulista','cruzeiro':'Cruzeiro Esporte Clube',
 'bahia':'Esporte Clube Bahia','fluminense':'Fluminense Football Club','gremio':'Grêmio Foot-Ball Porto Alegrense','santos':'Santos Futebol Clube','vasco':'Club de Regatas Vasco da Gama',
 'athletico-paranaense':'Club Athletico Paranaense','atletico-mineiro':'Clube Atlético Mineiro','bragantino':'Red Bull Bragantino','sao-paulo':'São Paulo Futebol Clube','coritiba':'Coritiba Foot Ball Club',
 'vitoria':'Esporte Clube Vitória','fortaleza':'Fortaleza Esporte Clube','juventude':'Esporte Clube Juventude','mirassol':'Mirassol Futebol Clube','novorizontino':'Grêmio Novorizontino','vila-nova':'Vila Nova Futebol Clube',
 'botafogo':'Botafogo de Futebol e Regatas','ceara':'Ceará Sporting Club','chapecoense':'Associação Chapecoense de Futebol','internacional':'Sport Club Internacional','remo':'Clube do Remo','sport':'Sport Club do Recife',
 'goias':'Goiás Esporte Clube','atletico-goianiense':'Atlético Clube Goianiense','crb':'Clube de Regatas Brasil','criciuma':'Criciúma Esporte Clube','cuiaba':'Cuiabá Esporte Clube','operario-pr':'Operário Ferroviário Esporte Clube',
 'athletic':'Athletic Club (Minas Gerais)','botafogo-sp':'Botafogo Futebol Clube (Ribeirão Preto)','ferroviaria':'Associação Ferroviária de Esportes','inter-de-limeira':'Associação Atlética Internacional (Limeira)',
 'maringa':'Maringá Futebol Clube','nautico':'Clube Náutico Capibaribe','santa-cruz':'Santa Cruz Futebol Clube','sao-bernardo':'São Bernardo Futebol Clube'}
UA={'User-Agent':'BRASFC-positions/1.0 (https://github.com/Andresilvadev-br/FUT; football game data check)'}
def raw(t):
    u='https://pt.wikipedia.org/w/index.php?'+urllib.parse.urlencode({'title':t,'action':'raw'})
    for _ in range(4):
        try:
            txt=urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30).read().decode()
            m=re.match(r'\s*#(?:REDIRECT|REDIRECIONAMENTO)\s*\[\[([^\]#|]+)',txt,re.I)
            return raw(m.group(1)) if m else txt
        except urllib.error.HTTPError as e:
            if e.code==404: return ''
            time.sleep(int(e.headers.get('retry-after') or 5)+1)
    return ''
os.makedirs('clubs',exist_ok=True)
for slug,title in TITLES.items():
    txt=raw(title)
    if '_pos' not in txt:
        # Muitos clubes guardam o elenco numa predefinição à parte ("Predefinição:Elenco do ...").
        for t in re.findall(r'\{\{\s*((?:Predefinição:)?Elenco[^|}\n]*)',txt):
            t=t.strip()
            if 'feminino' in t.lower() or 'atual de futebol' in t: continue
            extra=raw(t if t.startswith('Predefinição:') else 'Predefinição:'+t); time.sleep(.3)
            if '_pos' in extra: txt+='\n<!--TEMPLATE-->\n'+extra; break
    open(f'clubs/{slug}.txt','w').write(txt); print(slug,'elenco' if '_pos' in txt else 'sem elenco'); time.sleep(.5)
