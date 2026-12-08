# Banco de dados do multiplayer (Supabase)

Rode os scripts em ordem no Supabase: **SQL Editor → New query → colar → Run**.

| Script | O que faz |
|---|---|
| `001_inicial.sql` | Perfis (usuário), regiões, emissoras, segurança (RLS) e funções de compra (fundar, concessão, transmissor, operadora). |
| `002_social.sql` | Amigos por convite, chat privado (Papo) e rede social do multiplayer. |
| `004_produtoras.sql` | Produtoras, produções (mural de pilotos) e propostas de emissoras, com venda e transferência de dinheiro no servidor. |
| `003_contas.sql` | Preferências da conta (modo/função), save do single na nuvem, último acesso e limpeza automática de contas inativas há 90 dias. |

Os scripts podem ser rodados de novo sem apagar nada.

Configuração necessária no painel: **Authentication → Sign In / Providers → Email → desligar "Confirm email"**. O login é por usuário e o e-mail é interno.
