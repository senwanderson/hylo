# Auto-hospedagem do Hylo

Este guia descreve como subir um ambiente interno de teste do Hylo sem AWS, SendWithUs ou SendGrid. O comportamento original continua sendo o padrão quando as variáveis novas não estão definidas.

## Requisitos

- Docker e Docker Compose
- 4 GB de RAM livres para o build
- Um domínio e um proxy reverso com HTTPS para uso fora de `localhost` (Coolify já faz isso)

O aplicativo móvel publicado nas lojas aponta para `hylo.com`. Esta instalação atende o site web.

## Subir o ambiente de teste

```bash
cp .env.selfhost.example .env.selfhost
# Gere OIDC_KEYS no formato PKCS#1 (BEGIN RSA PRIVATE KEY):
openssl genrsa -traditional 3072 | base64 | tr -d '\n'
# Cole o valor em OIDC_KEYS no .env.selfhost

docker compose -f docker-compose.selfhost.yml --env-file .env.selfhost up --build
```

Serviços:

- Site: http://localhost:3000
- Mailpit (e-mails capturados): http://localhost:8025
- API interna: porta 3001, publicada só na rede do Compose

Na primeira subida o backend espera o Postgres, carrega `migrations/schema.sql` se o banco estiver vazio, registra essas migrações como aplicadas, grava tags e responsabilidades de sistema e então roda `yarn migrate` para o que ainda faltar. O seed `groups.js` do repositório não é usado aqui: ele ainda grava a coluna `groups_posts.active`, que o schema atual não tem.

## Criar a primeira conta e o administrador

1. Abra o site e crie uma conta com e-mail e senha.
2. Abra o Mailpit, copie o código ou o link de verificação e confirme o e-mail.
3. Conclua o cadastro (nome e senha).
4. Descubra o id do usuário:

```bash
docker compose -f docker-compose.selfhost.yml --env-file .env.selfhost exec db \
  psql -U hylo -d hylo -c "SELECT id, email FROM users ORDER BY id;"
```

5. Coloque esse id em `HYLO_ADMINS` no `.env.selfhost` (vários ids separados por vírgula) e reinicie o backend e o worker.

O painel `/noo/admin` original usa login Google `@hylo.com`. Sem `ADMIN_GOOGLE_CLIENT_ID` esse login fica desligado. `HYLO_ADMINS` libera as checagens de administrador da API.

## Variáveis principais

| Variável | Função |
| --- | --- |
| `PUBLIC_URL` | URL pública do site. Entra no bundle do frontend; mude e reconstrua a imagem `web` se o domínio mudar. |
| `PROTOCOL`, `DOMAIN` | Base dos links gerados pelo backend (`DOMAIN` sem protocolo). |
| `STORAGE_DRIVER` | `local` (disco) ou `s3` (padrão quando a variável não existe). |
| `LOCAL_UPLOAD_DIR` | Pasta dos arquivos no disco. No Compose: `/data/uploads`, volume `hylo_uploads`. |
| `LOCAL_UPLOAD_PUBLIC_URL` | URL pública dos arquivos locais, em geral `${PUBLIC_URL}/uploads`. |
| `AWS_S3_*` | Credenciais e bucket S3. Continuam obrigatórias no driver `s3`. |
| `AWS_S3_ENDPOINT` | Endpoint S3 compatível (Garage, MinIO, Cloudflare R2). |
| `AWS_S3_FORCE_PATH_STYLE` | Padrão `true` quando há endpoint customizado. Defina `false` se o provedor exigir virtual-host. |
| `SENDWITHUS_KEY` | Se preenchida, o envio original pelo SendWithUs é usado. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `EMAIL_SENDER` | SMTP padrão quando o SendWithUs não está configurado. |
| `INBOUND_EMAIL_WEBHOOK_SECRET` | Segredo do webhook genérico de respostas por e-mail. |
| `DATABASE_SSL` | Em produção o Knex usa SSL. No Compose interno: `false`. |
| `HYLO_ADMINS` | Ids dos administradores da plataforma. |

Integrações opcionais (Mapbox, Google, Facebook, LinkedIn, Slack, Stripe, Sentry, Mixpanel, Segment, Intercom, OneSignal, Murmurations, Filestack) ficam desligadas com a chave vazia. O mapa web mostra um aviso quando não há token Mapbox. Sem chave Filestack, o navegador envia o arquivo direto para `/noo/upload`.

## Trocar disco local por S3 compatível

1. Crie o bucket e as chaves no Garage, MinIO ou R2.
2. No `.env.selfhost`:

```bash
STORAGE_DRIVER=s3
AWS_S3_ENDPOINT=https://s3.example.com
AWS_S3_FORCE_PATH_STYLE=true
AWS_REGION=us-east-1
AWS_S3_BUCKET=hylo
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_S3_CONTENT_URL=https://s3.example.com/hylo
```

3. Reinicie backend e worker. Arquivos já gravados no volume local não são copiados automaticamente.

O volume `hylo_uploads` pode ser montado depois com rclone (por exemplo em um Google Drive). O processo do Hylo só precisa enxergar a pasta `LOCAL_UPLOAD_DIR`.

## SMTP

Com `SENDWITHUS_KEY` vazia e `SMTP_HOST` definido, os e-mails transacionais saem pelo Nodemailer com templates simples: verificação de cadastro, redefinição de senha, convites e notificações.

No Compose de teste o Mailpit recebe tudo em `mailpit:1025`. Para um provedor real, aponte `SMTP_HOST`/`SMTP_PORT` e preencha usuário e senha. Use `SMTP_SECURE=true` na porta 465.

## Respostas por e-mail

O caminho original é o SendGrid Inbound Parse em `POST /noo/hook/comment` (multipart com `to`, `text`/`html`).

Para um Worker do Cloudflare Email Routing, defina `INBOUND_EMAIL_WEBHOOK_SECRET` e faça o Worker enviar o mesmo multipart, com o cabeçalho `X-Inbound-Email-Secret` ou `Authorization: Bearer <segredo>`. Sem esse segredo, o webhook genérico permanece desligado e vale a verificação SendGrid (ou o aviso de assinatura ausente, como no código original).

## Coolify

1. Crie um recurso Docker Compose apontando para este repositório e para `docker-compose.selfhost.yml`.
2. Cadastre as variáveis de `.env.selfhost`.
3. Publique só o serviço `web` na porta 3000. O proxy do Coolify termina HTTPS e encaminha o domínio.
4. Ajuste `PUBLIC_URL`, `PROTOCOL=https`, `DOMAIN=seu.dominio`, `LOCAL_UPLOAD_PUBLIC_URL=https://seu.dominio/uploads`, `AWS_S3_CONTENT_URL` igual, e `CORS_ALLOWED_ORIGINS=https://seu.dominio`.
5. Reconstrua a imagem `web` depois de mudar `PUBLIC_URL` ou tokens `VITE_*`.

O frontend encaminha `/noo`, `/uploads` e `/socket.io` para o backend, então um único domínio HTTPS basta.

## Limitações conhecidas

- O app das lojas continua apontando para `hylo.com`.
- Login Google/Facebook/LinkedIn/Slack exige as chaves correspondentes.
- Pagamentos Stripe, push OneSignal e o índice Murmurations ficam inativos sem chave.
- Os templates SMTP são versões simples; o visual completo continua no SendWithUs quando a chave existe.
- O worker de e-mail precisa estar no ar para a fila Kue entregar as mensagens.
- `schema.sql` vem de um dump recente; o entrypoint ignora diretivas e extensões que a imagem PostGIS de teste não oferece.
