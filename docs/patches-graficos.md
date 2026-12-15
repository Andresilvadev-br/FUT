# Pacotes gráficos (patches visuais locais)

Pacotes gráficos mudam só o **visual** da UltraPitch 2D: cores dos clubes, estádio "de fábrica", faixas, mosaico,
gramado, entorno, imagens e sons. Não mexem no banco de dados (jogadores, clubes, competições), nem nos resultados.

- Instalação: **Tela de jogo › Pacotes gráficos › Importar pacote gráfico** (arquivo `.json` ou `.brasfc-grafico`).
- Ficam guardados no próprio aparelho (IndexedDB `brasfc-v2-graficos`) e são carregados ao abrir o jogo. **Não precisa de internet.**
- Cada pacote pode ser ligado, desligado ou removido. Com vários pacotes ligados, o último da lista vence em cada campo.
- Tudo é validado ao importar. O que não passar é ignorado (a tela lista o que foi ignorado) e o visual original continua valendo.

## Formato

```json
{
  "format": "brasfc-pacote-grafico",
  "version": 1,
  "id": "meu-pacote",
  "name": "Meu pacote",
  "author": "Seu nome",
  "defaults": { "grass": "listras" },
  "clubs": {
    "bra-1-1": {
      "colors": ["#c4161c", "#111111", "#ffffff"],
      "stadium": { "architecture": "arena", "tiers": 3, "roof": true, "seats": "#c4161c", "structure": "#2a2f37", "image": "fachada" },
      "banners": ["Raça, amor e paixão", "Aqui é {c}"],
      "mosaic": "RUB",
      "grass": "xadrez",
      "scenery": "metropole",
      "flag": "bandeira",
      "ads": "placas",
      "grassTexture": "grama",
      "crowdTexture": "torcida",
      "kit": "camisa"
    }
  },
  "assets": {
    "bandeira": "data:image/png;base64,....",
    "placas": "data:image/webp;base64,...."
  },
  "sounds": {
    "goal": "data:audio/mpeg;base64,....",
    "crowd": "data:audio/ogg;base64,....",
    "whistle": "data:audio/wav;base64,....",
    "boo": "data:audio/mpeg;base64,...."
  }
}
```

### Campos

| Campo | Regra |
|---|---|
| `format`, `version` | sempre `"brasfc-pacote-grafico"` e `1` |
| `id` | 2 a 48 caracteres: letras minúsculas, números, `-` e `_` (instalar o mesmo `id` substitui o pacote) |
| `clubs` | chave = id do clube no banco (ex.: `bra-1-1`) ou o nome exato do clube; até 2.000 clubes |
| `defaults` | mesmos campos de um clube; valem para quem não tem entrada própria |
| `colors` | 1 a 3 cores `#rrggbb`: principal, secundária e terciária (arquibancadas, bandeiras, placas, uniforme) |
| `stadium.architecture` | uma das 20 arquiteturas: `modesto`, `bairro`, `interior`, `inacabado`, `popular`, `setores`, `assimetrico`, `ferradura`, `europeu`, `ingles`, `ingles-moderno`, `caldeirao`, `classico`, `olimpico`, `pista-aberta`, `sulamericano`, `arena`, `anel-duplo`, `retratil` ou `compacta` (veja `src/ultra-stadium.js`) |
| `stadium.tiers` | 1 a 3 anéis |
| `stadium.roof` | `true`/`false` |
| `stadium.seats`, `stadium.structure` | cores `#rrggbb` das cadeiras e da estrutura |
| `banners` | até 8 faixas de até 28 caracteres (`{c}` vira o nome curto do clube) |
| `mosaic` | até 6 letras para o mosaico em clássicos e finais |
| `grass` | `listras`, `xadrez`, `liso` ou `circulos` |
| `scenery` | `metropole`, `cidade`, `litoral`, `serra`, `campo`, `historico`, `residencial`, `morro`, `porto`, `industrial`, `universitario`, `parque`, `beira-rio`, `avenida` ou `cerrado` |
| `flag`, `ads`, `grassTexture`, `crowdTexture`, `kit`, `stadium.image` | nome de uma imagem em `assets` |
| `assets` | imagens como data URL base64 (PNG, JPEG ou WebP), até 4 MB cada |
| `sounds` | `goal`, `crowd`, `whistle`, `boo` como data URL base64 (MP3, OGG, WAV ou WebM), até 4 MB cada |

Tamanho máximo do pacote: 24 MB. Textos têm `<` e `>` removidos.

## O estádio do pacote e o menu Estádio

O estádio da carreira evolui com as obras do menu **Estádio** (veja `docs/estadio.md`). Por isso:

- a arquitetura e a cobertura do pacote valem para o estádio **"de fábrica"** (clube em que ninguém mexeu ainda);
- depois que o clube faz obras ou reforma, valem as obras do clube; cores, cadeiras, estrutura, faixas, mosaico, imagens e sons do pacote continuam valendo;
- o tamanho do estádio sempre vem da capacidade do clube.

## Fallback

Sem pacote (ou com um campo inválido), cada clube usa as próprias cores do banco (ou as cores lidas da camisa) e um estádio gerado
pela capacidade, com variação por clube. Sons de pacote que o aparelho não conseguir tocar voltam para os sons sintetizados.

## Licença e marcas

A versão pública do jogo não traz marcas, escudos ou fotos reais. Pacotes são feitos e instalados por quem joga, por conta própria;
não publique pacotes com material que você não tem direito de distribuir.
