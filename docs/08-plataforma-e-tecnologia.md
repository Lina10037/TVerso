# 8. Plataforma e tecnologia

## Web ou APK? → **Os dois, a partir do mesmo código.**
O jogo é **online e multijogador**: todos precisam ver as mesmas emissoras, grades, críticas e votos. Então o principal é o **servidor**, não o formato do app.

| Formato | Como | Vantagem |
|---|---|---|
| **Web (PWA)** | Publicado de graça no **GitHub Pages** | Abre em qualquer celular/PC por link; pode ser "instalado" na tela inicial; atualiza na hora |
| **APK Android** | O mesmo site empacotado com **Capacitor**, compilado pelo **GitHub Actions** | Ícone de app de verdade, como o Rotavia |

Tudo dá para fazer **só pelo celular**: o código fica no GitHub e as Actions publicam o site e geram o APK.

## Pilha proposta
| Parte | Escolha | Por quê |
|---|---|---|
| Interface | React + Vite + TypeScript | Moderno, rápido, ótimo para painéis de gestão |
| Visual | Tailwind CSS + biblioteca de gráficos | Aparência de estúdio/dashboard |
| Servidor e banco | **Supabase** (plano gratuito para começar) | Login, banco PostgreSQL, armazenamento de imagens/vídeos, tempo real |
| Regras do servidor | Funções do Supabase (Edge Functions) | Cálculo de audiência, fechamento semanal, segurança |
| Roteirista IA | Função do servidor chamando uma API de IA | A chave da IA fica escondida no servidor, nunca no app |
| Tarefas agendadas | Agendador do Supabase | Fechar a semana, calcular audiência e receita |
| Site | GitHub Pages | Grátis |
| APK | Capacitor + GitHub Actions | Gera o APK sem computador |

## Cuidados
- **Vídeos** ocupam muito espaço: limitar tamanho/duração do upload.
- **IA** tem custo por uso: o roteirista IA cobra dinheiro do jogo e terá limite diário.
- **Segurança:** cálculos de dinheiro e audiência rodam **só no servidor** (ninguém trapaceia pelo app).
