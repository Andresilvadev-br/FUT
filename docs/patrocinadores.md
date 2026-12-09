# Patrocinadores licenciados

O BRASFC V2 vem só com patrocinadores fictícios. Marcas reais e seus logotipos entram por um
pacote ZIP (Banco de dados e patches › Importar ZIP), e só se o pacote declarar a licença de uso.

```text
manifest.toml
sponsors/<id>/sponsor.toml
sponsors/<id>/logo.png      (opcional, PNG até 2048×2048)
```

```toml
# sponsors/minha-marca/sponsor.toml
name = "Minha Marca"
scope = "nacional"            # internacional, nacional ou regional
countries = ["BRA"]           # opcional: países onde a marca patrocina
states = ["SP", "RJ"]         # opcional: estados (marcas regionais)
min_strength = 60             # opcional: força mínima do clube
license = "Autorização por escrito de Minha Marca S.A., 2026"
license_url = "https://..."   # opcional
```

- Sem `license`, o patrocinador inteiro fica de fora (nome e logo). A tela do banco mostra quantos ficaram de fora.
- O logo fica guardado no banco local do jogo e funciona offline.
- O valor do contrato depende só do clube: a marca não muda a economia.
- Use só marcas e logotipos que você tem autorização para usar e distribuir. Não use logotipos gerados por IA ou imitações.
