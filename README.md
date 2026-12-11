# DanfeGen

Conversor de XML de NF-e para **DANFE A4** e **etiqueta térmica 80 mm**, executado inteiramente no navegador.

[Abrir o DanfeGen](https://danfe-gen.vercel.app) · [Repositório](https://github.com/alberto2santos/danfe-gen)

[![Deploy](https://img.shields.io/badge/deploy-vercel-000?logo=vercel)](https://danfe-gen.vercel.app)
[![CI](https://github.com/alberto2santos/danfe-gen/actions/workflows/ci.yml/badge.svg)](https://github.com/alberto2santos/danfe-gen/actions/workflows/ci.yml)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev)
[![PWA manifest](https://img.shields.io/badge/PWA-manifest-5A0FC8?logo=pwa)](https://danfe-gen.vercel.app)

![Prévia do DanfeGen](public/og-preview.png)

<!-- Substituir por um GIF curto (arrastar o XML, ver o DANFE, baixar o PDF) gravado da aplicação real. -->

> **Projeto independente.** O DANFE é um documento auxiliar da NF-e. O DanfeGen não é uma ferramenta oficial da SEFAZ nem de qualquer órgão governamental, não valida a autenticidade fiscal do documento e não substitui a consulta aos sistemas oficiais.

## Sobre

Você escolhe o XML da NF-e, confere os dados extraídos e baixa o DANFE em PDF ou imprime a etiqueta térmica. O XML é lido e o PDF é gerado no próprio navegador: nenhum arquivo é enviado a um servidor do projeto.

## Funcionalidades

- **DANFE A4:** gerado a partir dos dados extraídos do XML.
- **Etiqueta térmica 80 mm:** impressão pelo navegador, com layout próprio para impressoras térmicas.
- **Processamento em lote:** aceita ZIP ou pasta com até 50 XMLs, gera os PDFs em um Web Worker e entrega um ZIP de PDFs separados ou um único PDF mesclado. O nome dos arquivos aceita `{serie}`, `{numero}` e `{emitente}`.
- **Marca d'água conforme o estado do documento:** homologação, autorizada (cStat 100/150), denegada (110/301/302), sem protocolo e códigos desconhecidos têm apresentações distintas.
- **Configurações da empresa:** dados, logo e cor, salvos apenas no `localStorage` do seu navegador.
- **Logo antigo:** configurações salvas ou importadas com logo acima de 512 KB são preservadas e sinalizadas; uploads novos continuam limitados a 512 KB.
- **Compartilhamento:** usa a Web Share API com arquivos quando o navegador permite; caso contrário, baixa o PDF.
- **E-mail:** abre o aplicativo de e-mail do dispositivo com a mensagem preenchida. O PDF não é anexado automaticamente.
- **Tema claro e escuro** e layout responsivo. O manifest permite instalar o app em navegadores compatíveis; não há service worker nem garantia de funcionamento offline.

## Privacidade

- O parse do XML, a geração do PDF e o compartilhamento acontecem no navegador. O projeto não tem API nem funções de servidor.
- O Vercel Web Analytics registra visualizações de páginas e dados técnicos de acesso; não recebe o conteúdo dos XMLs nem dos PDFs.
- Tema e configurações da empresa ficam no `localStorage`. O conteúdo das notas não é salvo.
- Como em qualquer site, a hospedagem pode registrar dados técnicos de acesso (como endereço IP). Isso não inclui o conteúdo dos arquivos que você abre.
- Para conferir por conta própria: abra as ferramentas de desenvolvedor do navegador, vá à aba **Rede**, converta um XML e observe que nenhuma requisição leva o conteúdo do arquivo.

## Como usar

1. Abra o [DanfeGen](https://danfe-gen.vercel.app) e arraste o XML (ou um ZIP/pasta, para lote).
2. Confira os dados na pré-visualização.
3. Baixe o DANFE A4, compartilhe o PDF ou imprima a etiqueta térmica.

**Impressora térmica**, no diálogo de impressão do navegador: margens em *Nenhuma*, cabeçalhos e rodapés desmarcados, escala em 100% e papel 80 mm com comprimento automático.

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Interface | React 19, TypeScript 5.9 |
| Build | Vite 6 com SWC |
| Estilo | Tailwind CSS 3 |
| PDF | @react-pdf/renderer 4 |
| Validação | Zod 4 |
| ZIP | fflate (leitura de ZIP enviado) e JSZip (saída do lote no worker) |
| Testes | Vitest |
| Hospedagem | Vercel, como site estático |

## Arquitetura

O app é uma SPA estática. A regra de negócio fica separada da interface:

- `src/schemas/` valida o XML com Zod, e `src/utils/xmlParser.ts` extrai os dados da nota (`NFeDados`) do objeto validado.
- `src/components/Danfe/` contém o DANFE A4 e a etiqueta térmica.
- `src/hooks/useBatchProcessor.ts` coordena o lote, e o PDF de cada nota é gerado em um Web Worker, um por vez, para limitar o uso de memória.
- `src/contexts/` guarda o estado compartilhado (nota atual, empresa e tema). A configuração da empresa é validada campo a campo ao ser lida do `localStorage` ou importada.
- Código de barras Code 128 e QR Code são gerados em SVG, sem bibliotecas externas.

```text
danfe-gen/
├── public/                  # ícones, manifest, fontes e imagem Open Graph
├── src/
│   ├── components/          # Danfe, Help, Layout, Preview, Settings, UI, Upload
│   ├── contexts/            # CompanyContext, NFeContext, ThemeContext
│   ├── hooks/               # lote, geração de PDF, impressão térmica e parse de XML
│   ├── pages/               # página de ajuda
│   ├── schemas/             # nfeSchema, nfeProcSchema, companySchema
│   ├── types/               # tipos da NF-e e da empresa
│   └── utils/               # chave de acesso, CNPJ, Code 128, QR Code, formatadores e parser
├── tests/fixtures/          # XMLs fictícios usados nos testes
└── vercel.json              # deploy e política de segurança de conteúdo (CSP)
```

## Executar localmente

**Requisitos:** Node.js 20 ou superior e npm 10 ou superior.

```bash
git clone https://github.com/alberto2santos/danfe-gen.git
cd danfe-gen
npm install
npm run dev
```

Acesse [http://localhost:5173](http://localhost:5173). O projeto não usa variáveis de ambiente nem funções de servidor.

| Comando | Descrição |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | build de produção |
| `npm run preview` | serve o build localmente |
| `npm run analyze` | relatório do bundle em `dist/stats.html` |
| `npm run lint` | ESLint, sem avisos permitidos |
| `npm run type-check` | checagem de tipos |
| `npm test` | testes com Vitest |
| `npm run test:coverage` | testes com relatório de cobertura |
| `npm run audit` | auditoria de dependências |

## Testes

Os testes Vitest cobrem o parser, as regras de marca d'água, a validação da configuração da empresa e formatadores. O corpus em `tests/fixtures/` reúne XMLs **fictícios** que exercitam situações como muitos itens (paginação), observações longas, vários volumes, duplicatas, diferentes CST/CSOSN, homologação e produção, nota denegada, ausência de protocolo, chave de acesso válida e inválida, e presença ou ausência do grupo `pag`.

Última execução: 76 testes passaram em 11 arquivos.

## Desempenho

- JS carregado na entrada: **544,83 kB** bruto (**168,48 kB** gzip). O renderer de PDF e o worker de lote são carregados fora da entrada inicial.
- Chunk do renderer de PDF: **1.576,55 kB** bruto (**528,67 kB** gzip). O worker de lote: **2.273,28 kB** bruto (**787,78 kB** gzip).
- Lighthouse 12.8.2 mobile no preview de produção: Performance **64**, LCP **5,8 s**, CLS **0**, INP indisponível no teste de laboratório e TBT **30 ms**. A auditoria recebeu scripts do Kaspersky (incluindo um script de 192 kB e 5,3 s de atraso de renderização), então Performance e LCP não representam uma medição isolada do app.
## Limitações

- Cada XML pode ter até 1 MB. ZIPs e pastas têm limite total de 50 MB e até 50 XMLs por lote.
- Quando o dígito verificador da chave é inválido, o app mostra um aviso e permite continuar a gerar o DANFE; chave ausente ou malformada também gera um aviso.
- O grupo de pagamento (`pag`) não é exibido no DANFE. XMLs sem esse grupo são aceitos.
- O schema reconhece campos como IBS/CBS e ICMSUFDest, mas isso não significa que o projeto implemente ou valide todas as regras fiscais, cálculos ou versões de leiaute. Confirme os requisitos na documentação oficial vigente e com um profissional qualificado.
- O compartilhamento de arquivos depende do suporte do navegador; sem ele, o PDF é baixado.
- O manifest permite instalar o app, mas não há service worker: o funcionamento offline não é garantido.

## Licença

MIT © 2026 [Alberto Luiz](https://github.com/alberto2santos). Veja o arquivo [LICENSE](LICENSE).
