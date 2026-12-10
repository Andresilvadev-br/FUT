import json,os
src=json.load(open('source.json'))
items=sorted((k,v) for k,v in src.items() if not any(c in k for c in ';=\n'))
body=';'.join(f'{k}={v}' for k,v in items)
head='''/* BRASFC V2 · posições de fonte pública para o banco do Brasfoot Next (gerado por tools/posicoes).
 * O banco só traz o grupo (GK, CB, FB, MF, FW). Aqui está a posição real de cada atleta identificado no Wikidata
 * (nome + ano de nascimento + nacionalidade) e lida da ficha do jogador na Wikipédia (inglês, depois português);
 * na Série A e B, também o elenco atual da página do clube (volante, meia, atacante). A primeira sigla é a principal,
 * as seguintes são secundárias, na ordem da ficha.
 * Chave: "Nome|PAÍS|ano de nascimento". Não edite à mão: correções vão em posicoes-reais.js, que vale sobre esta tabela. */
globalThis.BRASFC_SOURCE_POSITIONS = '''
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','src','posicoes-fonte.js'),'w').write(head+json.dumps(body,ensure_ascii=False)+';\n')
print(len(items), len(body))
