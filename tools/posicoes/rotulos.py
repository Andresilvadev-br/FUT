# Passo 3: nomes em inglês dos itens de posição (P413) que apareceram no Wikidata → labels.json.
import glob,json,urllib.request
ids=sorted({q for f in glob.glob('wd-*/*.json') for b in json.load(open(f)) for q in b.get('ps',{}).get('value','').split('|') if q})
lab={}
for i in range(0,len(ids),50):
    u='https://www.wikidata.org/w/api.php?action=wbgetentities&props=labels&languages=en&format=json&ids='+'|'.join(ids[i:i+50])
    d=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'BRASFC-positions/1.0 (https://github.com/Andresilvadev-br/FUT)'})))
    for k,v in d['entities'].items(): lab[k]=v.get('labels',{}).get('en',{}).get('value')
json.dump(lab,open('labels.json','w')); print(len(lab),'posições')
