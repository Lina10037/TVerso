# 13. Função Produtora

A Produtora funciona no **single player** e no **multiplayer**.

## Banco de talentos
- São 5.300 atores, 4.500 produtores, 1.500 diretores, 2.000 roteiristas, 200 apresentadores e 100 jurados, todos **fictícios**.
- Cada talento é gerado a partir de um número fixo (semente). Por isso todos os jogadores veem os mesmos talentos, e nada disso ocupa espaço no servidor.
- Cada talento tem fama, talento, especialidades e cachê por episódio.
- **Reputação:** estrelas só aceitam empresas com prestígio suficiente (exigência ≈ fama × 0,75, com folga de 15 pontos).

## Criar uma produção (5 passos)
1. **Ideia:** título, formato (18 gêneros), logline, sinopse, classificação e pôster (imagem, opcional).
2. **Roteiro:** você escreve o piloto ou contrata um roteirista, que entrega o texto. O texto continua editável.
3. **Ficha técnica:** cenários, duração do episódio, número de episódios, nível de efeitos e dias de gravação externa.
4. **Elenco e equipe:** diretor e personagens, cada um com um ator. O talento aceita ou recusa.
5. **Orçamento e piloto:** nota técnica estimada (roteiro, ficha, elenco, direção, produção, estrelas) e custo. Produzir o piloto custa 1 episódio.

## Vender
- **Single:**
  1. As emissoras robôs avaliam o piloto e fazem propostas por episódio.
  2. Ao aceitar uma proposta, você recebe o valor de todos os episódios e paga a produção dos que faltam.
  3. O programa entra na grade da emissora compradora, e você acompanha a audiência média.
  4. Boa audiência dá prestígio.
- **Multi:**
  1. Os pilotos à venda aparecem no **mural** e na seção **Pilotos à venda** das emissoras de outros jogadores.
  2. As emissoras leem o roteiro e fazem uma proposta.
  3. A produtora aceita, e o dinheiro passa de uma conta para a outra no servidor.
  4. A produtora não pode comprar a própria produção.

## Limitações atuais
- O roteirista monta o texto a partir de modelos. Um roteirista com IA de verdade exige uma chave de API no servidor (fase futura).
- No multi, a nota técnica e os cachês são calculados no navegador (versão beta). O dinheiro, porém, só muda no servidor.
- A grade online ainda não existe: a emissora que compra no multi recebe o programa quando a grade multiplayer for construída.
