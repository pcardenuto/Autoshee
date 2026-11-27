# PRANCHA — Oficina de Montagem para Aprovação de Design

Ferramenta web local desenhada sob a filosofia **Shaker** (*a beleza repousa na utilidade*) para agrupar múltiplas pranchetas de formatos mistos (Stories `9:16`, Feeds `4:5`, Quadrados `1:1`, Carrosséis e Banners horizontais) em **uma única prancha estratégica** para aprovação rápida no **iPhone** e na **Web**.

## Principais Recursos

- **Upload em lote + Colagem direta (`⌘V`)**: Arraste todas as pranchetas exportadas (`PNG`, `JPG`, `WebP`, `SVG`) ou cole frames copiados diretamente do Figma.
- **4 Presets Estratégicos sem cortes (Zero Crop)**:
  - **iPhone · Vertical**: Banners largos em 100% de largura + pares/trios verticais matematicamente justificados para rolagem vertical no celular.
  - **Web · Bento Panorama**: Linhas editoriais justificadas nas margens esquerda e direita para visualização em monitores.
  - **Setores · Por Formato**: Agrupa automaticamente Stories, Feeds e Peças Horizontais com divisórias técnicas.
  - **Tira 1:1 · Foco Total**: Coluna única para peças com textos densos que exigem leitura sem zoom.
- **Carrosséis Conectados**: Reconhece lâminas sequenciais automaticamente (`Carrossel_01`, `Carrossel_02`...) ou permite unir/separar qualquer par vizinho com 1 clique.
- **Cabeçalho Técnico & Numeração Tabular (`01`, `02`, `03...`)**: Facilita retornos objetivos no WhatsApp/Slack (*"Ajustar o título da 04"*), sem jamais cobrir pixels da arte.
- **Simulador Real iPhone 16 Pro & Web**: Teste a rolagem e a leitura em pinça (`1.8×`) antes de exportar.
- **Exportação Nativa de Alta Definição**:
  - **PDF Único 1.7 Vetorial + Pixels Originais**: Geometria e textos vetoriais com cada arte embutida em resolução nativa (sem compressão de mensageiros e com zoom infinito no iOS QuickLook / WhatsApp).
  - **PNG Master Retina (`2×`)** e **JPG Calibrado (`≤ 4096 px`)**.
  - **Kit Duplo**: Baixa de uma só vez a versão PDF vertical para iPhone + PNG panorâmico para Web.

## Como Executar

### Opção 1 — Versão Portátil (Duplo Clique, Sem Servidor)
Abra diretamente o arquivo `Prancha-Portable.html` em qualquer navegador (Safari, Chrome, Arc). Você pode arrastá-lo para os Favoritos ou Dock do macOS.

Para regerar o arquivo portátil após editar os módulos:
```bash
/usr/local/bin/node scripts/build-portable.mjs
```

### Opção 2 — Servidor Local de Desenvolvimento
```bash
/usr/local/bin/node server.mjs
```
Acesse `http://127.0.0.1:4173`.
