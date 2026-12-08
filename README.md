# 📺 TVerso

**TVerso** é um jogo online de simulação da indústria da televisão (estilo *TV Tycoon*, mais avançado).
Os jogadores comandam emissoras, criam produções, escrevem críticas ou votam como telespectadores — tudo num mundo compartilhado, competindo por **audiência** e **prestígio**.

> Status: **Emissora jogável.** O modo CEO da Rede já funciona contra 3 emissoras do computador (veja docs/11). As outras funções vêm a seguir.
>
> 🎮 Jogar: https://lina10037.github.io/TVerso/

## As 4 funções
| Função | Resumo |
|---|---|
| 🏢 **CEO da Rede** | Cria uma emissora (aberta ou a cabo), monta a grade semanal, encomenda séries, compra conteúdo e cuida das finanças. |
| 🎬 **Produtora** | Cria programas do zero: roteiro, orçamento, elenco, piloto. Apresenta à comunidade e negocia com as emissoras. |
| ✍️ **Crítico** | Analisa os roteiros e dados das produções, dá notas, escreve notícias, artigos e entrevistas. |
| 🛋️ **Telespectador** | Vota nos programas favoritos, dá feedback e ganha prêmios por votar com frequência. Pode mudar de função depois. |

## Ideia central
Toda produção é **baseada em texto**: o jogador escreve o **roteiro detalhado** (ou contrata um roteirista que gera com IA).
Críticos e telespectadores **não avaliam um vídeo** — avaliam o **roteiro e os dados da produção** (cenários, duração, enredo, elenco, orçamento…).
A mídia de divulgação (**imagem** ou **vídeo**) é opcional; vídeo gera mais impacto.

## Documentação
1. [Visão geral](docs/01-visao-geral.md)
2. [Funções e permissões](docs/02-funcoes-e-permissoes.md)
3. [Fluxo de produção](docs/03-fluxo-de-producao.md)
4. [Avaliação: críticos e telespectadores](docs/04-avaliacao.md)
5. [Banco de talentos e tipos de programa](docs/05-talentos-e-tipos.md)
6. [Economia e audiência](docs/06-economia-e-audiencia.md)
7. [Modelo de dados](docs/07-modelo-de-dados.md)
8. [Plataforma e tecnologia](docs/08-plataforma-e-tecnologia.md)
9. [Telas e identidade visual](docs/09-telas-e-visual.md)
10. [Roteiro de desenvolvimento](docs/10-roadmap.md)
11. [Regras do modo Emissora (jogável)](docs/11-regras-emissora.md)
13. [Função Produtora](docs/13-produtora.md)
12. [Visão expandida: modos, novas funções, licenciamento, figurinhas, TV com controle](docs/12-visao-expandida.md)

## Estrutura de pastas
```
TVerso/
├── docs/               # Toda a definição do jogo (comece aqui)
├── app/                # Aplicativo (Web/PWA + APK) — vazio por enquanto
│   └── src/
│       ├── modules/    # Uma pasta por área do jogo (rede, produtora, critico, espectador…)
│       ├── components/ # Peças visuais reaproveitáveis
│       ├── services/   # Conexão com o servidor, IA, upload de mídia
│       └── styles/     # Tema visual
├── backend/            # Banco de dados, regras do servidor e tarefas automáticas
│   ├── database/       # Tabelas (a partir do docs/07)
│   ├── functions/      # Funções do servidor (IA roteirista, simulação semanal…)
│   └── seed/           # Geração do banco de talentos fictícios
└── .github/workflows/  # Publicação automática do site (e do APK no futuro)
```
