import re
def field(txt, names):
    for nm in names:
        m=re.search(r'\|\s*'+nm+r'\s*=(.*?)(?=\n\s*\|\s*[\wçãáéíóú_ -]+\s*=|\n\s*\}\})', txt, re.S|re.I)
        if m and m.group(1).strip(): return m.group(1)
    return None
def clean(s):
    s=re.sub(r'<ref[^>]*/>','',s); s=re.sub(r'<ref.*?</ref>','',s,flags=re.S); s=re.sub(r'<!--.*?-->','',s,flags=re.S)
    s=re.sub(r'<br\s*/?>',',',s)
    # links: keep target + label
    s=re.sub(r'\[\[([^\]|]*)\|([^\]]*)\]\]',lambda m: ' '+m.group(1).replace('#',' ')+' ⟂ '+m.group(2)+' ',s)
    s=re.sub(r'\[\[([^\]]*)\]\]',lambda m:' '+m.group(1).replace('#',' ')+' ',s)
    s=re.sub(r'\{\{\s*(?:nowrap|nobr|hlist|plainlist|flatlist|ubl|unbulleted list|small)\s*\|','',s,flags=re.I)
    s=re.sub(r'\{\{[^{}]*\}\}','',s)
    s=s.replace('}}','').replace('{{','')
    return s.lower()
EN=[ # (pattern, code) - order of checks within a segment: specific first
 (r'goal ?keeper','GOL'),
 (r'right[- ]?(?:wing[- ]?)?back|right full[- ]?back','LD'),(r'left[- ]?(?:wing[- ]?)?back|left full[- ]?back','LE'),
 (r'wing[- ]?back|full[- ]?back','LAT'),
 (r'cent(?:re|er)[- ]?back|central defender|sweeper|stopper|libero','ZAG'),
 (r'defensive midfield|holding midfield|deep[- ]lying playmaker|anchor man|regista','VOL'),
 (r'attacking midfield|playmaker|number 10|trequartista|advanced playmaker','MEI'),
 (r'central midfield|box[- ]to[- ]box|mezzala','MC'),
 (r'right wing(?:er)?\b|right midfield|right[- ]sided','PD'),(r'left wing(?:er)?\b|left midfield|left[- ]sided','PE'),
 (r'winger|wide midfield|wide forward|inside forward|\bwing\b','PONTA'),
 (r'cent(?:re|er)[- ]forward|striker|second striker|target man|false nine|centre forward','ATA'),(r'forward|attacker','FWD'),
 (r'defender','DEF'),(r'midfielder|midfield','MID'),
]
PT=[
 (r'goleiro|guarda[- ]redes|arqueiro','GOL'),
 (r'lateral[- ]direit|ala[- ]direit|defesa[- ]direit','LD'),(r'lateral[- ]esquerd|ala[- ]esquerd|defesa[- ]esquerd','LE'),
 (r'\blateral|\bala\b','LAT'),
 (r'zagueiro|defesa[- ]central|defensor central|beque|líbero|libero','ZAG'),
 (r'primeiro volante|volante|médio defensivo|medio defensivo|trinco|cabeça de área','VOL'),
 (r'segundo volante|médio centro|meio[- ]campo central|box','MC'),
 (r'meia[- ]armador|meia[- ]atacante|meia[- ]ofensivo|médio ofensivo|meia[- ]esquerda|meia[- ]direita|armador|\bmeia\b','MEI'),
 (r'ponta[- ]direit|extremo[- ]direit','PD'),(r'ponta[- ]esquerd|extremo[- ]esquerd','PE'),
 (r'\bponta\b|ponteiro|extremo|winger','PONTA'),
 (r'centroavante|centro[- ]avante|ponta[- ]de[- ]lança|avançado[- ]centro|segundo atacante|centro-?avante','ATA'),(r'atacante|avançado','FWD'),
 (r'defensor|zagueir|defesa','DEF'),(r'meio[- ]campista|médio|medio|meio[- ]campo','MID'),
]
def codes(raw, lang):
    if not raw: return []
    s=clean(raw); table=EN if lang=='en' else PT
    segs=re.split(r'[,/;\n*•]|\band\b|\bou\b|\be\b|\bor\b|·',s)
    out=[]
    GEN={'MID','DEF','LAT','PONTA','FWD'}
    def first(part):
        for pat,code in table:
            if re.search(pat,part): return code
    for seg in segs:
        hits=[c for c in (first(p) for p in seg.split('⟂')) if c]
        if not hits: continue
        spec=[c for c in hits if c not in GEN]
        found=spec[-1] if spec else hits[-1]
        if found not in out: out.append(found)
    return out
