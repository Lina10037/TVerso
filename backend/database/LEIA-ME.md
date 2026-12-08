# Banco de dados do multiplayer (Supabase)

Rode os scripts em ordem no Supabase: **SQL Editor → New query → colar → Run**.

| Script | O que faz |
|---|---|
| `001_inicial.sql` | Perfis (usuário), regiões, emissoras, segurança (RLS) e funções de compra (fundar, concessão, transmissor, operadora). |
| `002_social.sql` | Amigos por convite, chat privado (Papo) e rede social do multiplayer. |
| `003_contas.sql` | Preferências da conta (modo/função), save do single na nuvem, último acesso e limpeza automática de contas inativas há 90 dias. |
| `004_produtoras.sql` | Produtoras, produções (mural de pilotos) e propostas de emissoras, com venda e transferência de dinheiro no servidor. |
| `005_multiplayer.sql` | Multiplayer jogável: save separado do multi, grade publicada de cada emissora, entrada no ar conferida no servidor e sincronização do caixa (com teto de lucro por hora). |
| `006_publico.sql` | Público-alvo dos canais fechados (livre, infantil, adolescente, adulto, nostálgico). TV aberta é sempre livre. |
| `007_canais.sql` | Concessão de qualquer canal de 2 a 69: o jogador digita o número e o servidor confere se está livre. |
| `008_redes.sql` | Operadoras de cabo e streamings no multiplayer: tabela de redes, sincronização com teto de lucro e emissoras escolhendo a operadora de um jogador. |
| `009_pacotes.sql` | Convites e propostas entre operadoras e emissoras de jogadores para entrar no pacote, multissinal (aberta + cabo) e rede começando do zero. |

Os scripts podem ser rodados de novo sem apagar nada.

Configuração necessária no painel: **Authentication → Sign In / Providers → Email → desligar "Confirm email"**. O login é por usuário e o e-mail é interno.
