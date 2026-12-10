# Passo 1: lê os squad.csv e youth.csv do banco do Brasfoot Next (pasta clubs/ do repositório brasfoot-next/database).
# Uso: python3 linhas.py /caminho/do/database  → rows.json e levels.json
import csv,glob,json,os,re,sys
base=os.path.join(sys.argv[1],'clubs')
rows=[]
for f in sorted(glob.glob(base+'/*/*/squad.csv'))+sorted(glob.glob(base+'/*/*/youth.csv')):
    club=os.path.relpath(os.path.dirname(f),base)
    for i,r in enumerate(csv.DictReader(open(f,encoding='utf-8'))):
        rows.append(dict(club=club,kind='y' if f.endswith('youth.csv') else 's',i=i,**r))
json.dump(rows,open('rows.json','w'),ensure_ascii=False)
# Nível de cada clube (club.toml), para a busca direta começar pelas ligas de cima.
levels={}
for f in glob.glob(base+'/*/*/club.toml'):
    m=re.search(r'^level\s*=\s*(\d+)',open(f,encoding='utf-8').read(),re.M)
    levels[os.path.relpath(os.path.dirname(f),base)]=int(m.group(1)) if m else 0
json.dump(levels,open('levels.json','w'))
print(len(rows),'atletas')
