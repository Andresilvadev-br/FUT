"""Create a Windows x64 COFF object with the game icon (.rsrc: RT_ICON + RT_GROUP_ICON).

GNU ld copies the .rsrc section into the executable and points the resource data directory at it,
so Explorer, shortcuts and the taskbar show the BRASFC icon. Usage: windows-icon.py icon.ico out.obj
"""

from pathlib import Path
from struct import pack, unpack_from
from sys import argv

RT_ICON, RT_GROUP_ICON, LANGUAGE = 3, 14, 0x0416  # pt-BR

ico = Path(argv[1]).read_bytes()
reserved, kind, count = unpack_from('<HHH', ico, 0)
if reserved != 0 or kind != 1 or not count:
    raise SystemExit('arquivo .ico inválido')
images = []
for i in range(count):
    width, height, colors, _, planes, bits, size, offset = unpack_from('<BBBBHHII', ico, 6 + 16 * i)
    images.append(((width, height, colors, planes, bits), ico[offset:offset + size]))

# Diretório do grupo (GRPICONDIR): as mesmas entradas do .ico, com o id do recurso no lugar do offset.
group = pack('<HHH', 0, 1, count) + b''.join(
    pack('<BBBBHHIH', w, h, c, 0, p, b, len(data), i + 1) for i, ((w, h, c, p, b), data) in enumerate(images))

# Árvore: raiz (tipos) -> nomes (ids) -> idioma -> entrada de dados.
types = [(RT_ICON, [(i + 1, data) for i, (_, data) in enumerate(images)]), (RT_GROUP_ICON, [(1, group)])]


def directory(entries):
    return pack('<IIHHHH', 0, 0, 0, 0, 0, entries)


# Primeiro calcula o tamanho de cada nível para conhecer os offsets.
root_size = 16 + 8 * len(types)
names_size = sum(16 + 8 * len(items) for _, items in types)
leaves = sum(len(items) for _, items in types)
langs_size = leaves * (16 + 8)
entries_size = leaves * 16
data_start = root_size + names_size + langs_size + entries_size

blob = bytearray()
relocations = []
names_at = root_size
langs_at = root_size + names_size
entries_at = langs_at + langs_size
payload = bytearray()
payload_offsets = []

# Raiz
blob += directory(len(types))
offset = names_at
for type_id, items in types:
    blob += pack('<II', type_id, 0x80000000 | offset)
    offset += 16 + 8 * len(items)
# Nomes
lang_index = 0
for _, items in types:
    blob += directory(len(items))
    for name_id, _ in items:
        blob += pack('<II', name_id, 0x80000000 | (langs_at + 24 * lang_index))
        lang_index += 1
# Idiomas
for index in range(leaves):
    blob += directory(1) + pack('<II', LANGUAGE, entries_at + 16 * index)
# Entradas de dados (o RVA é corrigido pelo linker: relocação ADDR32NB contra a própria seção)
all_items = [data for _, items in types for _, data in items]
cursor = data_start
for data in all_items:
    relocations.append(len(blob))
    blob += pack('<IIII', cursor, len(data), 0, 0)
    cursor += len(data) + (-len(data) % 8)
assert len(blob) == data_start
for data in all_items:
    blob += data + b'\0' * (-len(data) % 8)

# Objeto COFF com uma seção .rsrc, suas relocações e o símbolo da seção.
header_size, section_size = 20, 40
raw_at = header_size + section_size
reloc_at = raw_at + len(blob)
symbols_at = reloc_at + 10 * len(relocations)
obj = bytearray()
obj += pack('<HHIIIHH', 0x8664, 1, 0, symbols_at, 2, 0, 0)
obj += pack('<8sIIIIIIHHI', b'.rsrc', 0, 0, len(blob), raw_at, reloc_at, 0, len(relocations), 0, 0x40000040)
obj += blob
for at in relocations:
    obj += pack('<IIH', at, 0, 3)  # IMAGE_REL_AMD64_ADDR32NB, símbolo 0 (.rsrc)
obj += pack('<8sIhHBB', b'.rsrc', 0, 1, 0, 3, 1)
obj += pack('<IHHIHB3s', len(blob), len(relocations), 0, 0, 0, 0, b'')
obj += pack('<I', 4)  # tabela de strings vazia
Path(argv[2]).write_bytes(obj)
