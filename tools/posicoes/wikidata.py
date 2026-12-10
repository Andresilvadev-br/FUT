# Passo 2: procura cada nome do banco no Wikidata (rótulo e, na segunda passada, nomes alternativos), trazendo
# nascimento, nacionalidade (ISO), posições (P413) e os artigos da Wikipédia em inglês e português.
# Uso: python3 wikidata.py rotulo   (grava wd-rotulo/*.json)
#      python3 wikidata.py alternativo   (só nomes que a primeira passada não achou; grava wd-alternativo/*.json)
import glob,json,os,sys,time,urllib.parse,urllib.request
mode=sys.argv[1] if len(sys.argv)>1 else 'rotulo'
UA={'User-Agent':'BRASFC-positions/1.0 (https://github.com/Andresilvadev-br/FUT; football game data check)','Accept':'application/sparql-results+json'}
names=sorted({r['name'] for r in json.load(open('rows.json'))})
if mode=='alternativo':
    have={b['n']['value'] for f in glob.glob('wd-rotulo/*.json') for b in json.load(open(f))}
    names=[n for n in names if n not in have]
prop='rdfs:label' if mode=='rotulo' else 'skos:altLabel'
out='wd-'+mode; os.makedirs(out,exist_ok=True)
B=100
def run(batch):
    vals=' '.join(f'{json.dumps(n,ensure_ascii=False)}@{l}' for n in batch for l in ('en','mul','pt','es'))
    q=f'''SELECT ?n ?p ?b ?en ?pt (GROUP_CONCAT(DISTINCT STRAFTER(STR(?pos),"entity/");separator="|") AS ?ps) (GROUP_CONCAT(DISTINCT ?iso;separator="|") AS ?c) WHERE {{
 VALUES ?n {{ {vals} }} ?p {prop} ?n . ?p wdt:P106 wd:Q937857 .
 OPTIONAL {{ ?p wdt:P413 ?pos }} OPTIONAL {{ ?p wdt:P569 ?b }} OPTIONAL {{ ?p wdt:P27/wdt:P298 ?iso }}
 OPTIONAL {{ ?sen schema:about ?p; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?en }}
 OPTIONAL {{ ?spt schema:about ?p; schema:isPartOf <https://pt.wikipedia.org/>; schema:name ?pt }} }} GROUP BY ?n ?p ?b ?en ?pt'''
    data=urllib.parse.urlencode({'query':q,'format':'json'}).encode()
    return json.load(urllib.request.urlopen(urllib.request.Request('https://query.wikidata.org/sparql',data=data,headers=UA),timeout=60))
i=k=0
while i<len(names):
    path=f'{out}/{k:04d}.json'
    if os.path.exists(path): i+=B; k+=1; continue
    try:
        json.dump(run(names[i:i+B])['results']['bindings'],open(path,'w'),ensure_ascii=False); print(k,flush=True); i+=B; k+=1
    except Exception as e: print(k,'ERR',str(e)[:150],flush=True); time.sleep(10)
    time.sleep(1)
