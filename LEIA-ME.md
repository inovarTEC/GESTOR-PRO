# AutoGestor Pro: etapa 1 (Netlify Database)

1. Confira se a sua conta Netlify está em um plano baseado em créditos.
2. Brevo: valide o remetente e crie a chave de API.
3. GitHub: envie o projeto para um repositório privado. Apague a pasta `db` antiga, se ela existir.
4. Netlify: importe o repositório e cadastre APP_URL (sem barra no final), BREVO_API_KEY e EMAIL_FROM.
   Não cadastre DATABASE_URL na Netlify.
5. Publique. O pacote @netlify/database cria o banco e a migração cria as tabelas.
6. Teste: criar conta, confirmar o e-mail, ver o painel, sair e entrar.

Mudanças no banco: crie um novo arquivo (0002_nome.sql). Não edite uma migração já aplicada.
No computador (opcional): use a Netlify CLI com `netlify dev`.
Railway: configure DATABASE_URL, aplique as migrações e copie os dados.

Ainda não incluído: recuperação de senha, bloqueio de e-mails temporários e limite de cadastros por IP.
