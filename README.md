## Seja bem-vindo(a)! 
Estou no início da minha jornada, mas já tenho alguns projetos bem legais saindo do papel. 
Quem quiser conhecer o meu trabalho e ter acesso a tudo de graça, é só conferir aqui:

[Acesse meus projetos de graça](https://pdariusxvii.github.io/mv-collection-exposicao/)

---

## Como adicionar, editar ou remover um card

Edite **somente** o arquivo `data/projects.json`. Cada bloco `{ ... }` é um card.

- **Adicionar:** copie o modelo abaixo para dentro da lista, separando os blocos com vírgula.
- **Remover:** apague o bloco inteiro e ajuste a vírgula.
- **Ordem:** dentro de cada categoria, os cards seguem a ordem do arquivo.

```json
{
  "id": "meu-projeto",
  "title": "MEU PROJETO",
  "description": "O que ele faz.",
  "category": "Aplicativo",
  "tags": ["Android"],
  "coverUrl": "https://exemplo.com/capa.png",
  "images": ["https://exemplo.com/tela-1.png"],
  "version": "1.0.0",
  "updatedAt": "2026-12-26T00:00:00Z",
  "links": [{ "label": "Baixar app", "url": "https://exemplo.com/app" }]
}
```

Só `id` (único) e `title` são obrigatórios. Cada card aceita até 5 imagens e 2 vídeos.
Imagens também podem ficar na pasta `data/` (ex.: `data/capas/x.png` vira `"capas/x.png"`).

Depois é só enviar para a branch `main`: o GitHub Actions publica o site.
Para conferir o arquivo no computador: `npm run validate`.

No GitHub, em **Settings → Pages → Source**, a opção deve ser **GitHub Actions**.
