# 7. Modelo de dados (rascunho)

Lista das "tabelas" que o banco vai ter. Ainda não é código — é o mapa.

## Contas
- **jogadores** — id, nome, e-mail, avatar, funcao_ativa (rede | produtora | critico | espectador), prestigio, criado_em
- **trocas_de_funcao** — jogador, de, para, data

## Empresas
- **emissoras** — id, dono, nome, logo, cores, tipo (aberta | cabo), caixa, prestigio
- **produtoras** — id, dono, nome, logo, caixa, prestigio
- **transacoes** — empresa, tipo, valor, descricao, semana

## Talentos
- **talentos** — id, nome, idade, genero, categoria (ator | produtor | diretor | roteirista | apresentador | jurado), fama, talento, especialidades, cache_base, estilo_escrita
- **contratos** — talento, empresa, producao, cache, inicio, fim

## Produções
- **producoes** — id, dono (emissora ou produtora), titulo, tipo, genero, publico_alvo, classificacao, logline, sinopse, status (ideia | roteiro | piloto | pitch | negociando | encomendada | no_ar | encerrada), hype
- **roteiros** — producao, episodio, texto, autor (jogador | ia), roteirista_contratado, versao
- **biblias** — producao, personagens, mundo, arcos
- **personagens** — producao, nome, descricao, ator_escalado
- **ficha_tecnica** — producao, cenarios[], duracao_min, num_episodios, ambientacao, nivel_efeitos, locacoes
- **orcamentos** — producao, itens[], total_por_episodio, total
- **midias** — producao, tipo (imagem | video), url

## Mercado
- **pitches** — producao, publicado_em
- **propostas** — producao, emissora, valor_por_episodio, episodios, exclusividade, horario, status
- **catalogo_licenciado** — filmes/séries/documentários fictícios à venda

## Grade e audiência
- **grade** — emissora, semana, dia, horario, producao, episodio
- **audiencias** — grade_item, pontos, por_faixa_publico, receita
- **semanas** — numero, inicio, fim, status

## Avaliação e mídia do jogo
- **criticas** — critico, producao, notas_por_criterio, nota_final, texto
- **votos** — espectador, producao, semana
- **reacoes_comentarios** — jogador, alvo, tipo, texto
- **noticias** — autor, titulo, texto, tipo (noticia | opiniao | entrevista)
- **entrevistas** — critico, entrevistado, perguntas, respostas
- **premios** — ano, categoria, vencedor
- **recompensas_espectador** — espectador, sequencia_votos, fichas
