# Etapa 4: planos e Mercado Pago
1. Mercado Pago Developers: crie a aplicação e copie o Access Token. Comece pelas credenciais de TESTE.
2. Em Webhooks da aplicação, configure a URL https://SEU-SITE/api/webhooks/mercadopago, ative "Planos e assinaturas" (subscription_preapproval) e copie a assinatura secreta.
3. Netlify: cadastre MP_ACCESS_TOKEN e MP_WEBHOOK_SECRET e publique de novo.
4. Teste com contas de teste (vendedor e comprador): assine, confira em /planos, cancele.
5. Só depois troque para as credenciais de produção.
Se o log mostrar "Mercado Pago 400", envie a mensagem (sem o token).
Ainda não incluído: botão de cancelar dentro do app, e-mails de vencimento, bloqueio de relatórios.
