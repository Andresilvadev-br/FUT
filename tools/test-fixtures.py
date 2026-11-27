from pathlib import Path
from sys import argv
from zipfile import ZIP_DEFLATED, ZipFile

directory = Path(argv[1] if len(argv) > 1 else "dist/test-fixtures")
directory.mkdir(parents=True, exist_ok=True)
with ZipFile(directory / "base.zip", "w", ZIP_DEFLATED) as archive:
    archive.writestr("amostra-main/manifest.toml", 'format = 1\nid = "teste/base"\nkind = "base"\nname = "Liga de teste"')
    archive.writestr("amostra-main/leagues/bra.toml", """
country = "BRA"
[[divisions]]
division = 1
teams = 2
division_name = "Primeira"
[[divisions]]
division = 2
teams = 2
division_name = "Segunda"
""")
    for index, city in enumerate(("cobre", "azul", "sul", "farol")):
        base = f"amostra-main/clubs/bra/{city}"
        archive.writestr(f"{base}/club.toml", f'name = "{city.title()} FC"\nlevel = {24 - index}\ncolors = ["#122233"]')
        archive.writestr(f"{base}/squad.csv", 'name,position,age,potential\n"Oliveira, João",GK,31,4\n')
with ZipFile(directory / "patch.zip", "w", ZIP_DEFLATED) as archive:
    archive.writestr("manifest.toml", 'format = 1\nid = "teste/patch"\nkind = "patch"\nname = "Liga atualizada"')
    archive.writestr("clubs/bra/cobre/squad.csv", 'name,position,age,potential\nMário do Patch,GK,28,6\n')
