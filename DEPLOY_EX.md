# Деплой Egemen Qazaqstan — Полное руководство

> Пошаговая инструкция по развёртыванию платформы на сервере.
> Каждый шаг содержит команду, объяснение и ожидаемый результат.
> Если что-то пошло не так — смотрите раздел [Устранение неполадок](#16-устранение-неполадок).

---

## Содержание

**Подготовка:**

1. [Что нам нужно (требования)](#1-что-нам-нужно-требования)
2. [Схема: как всё работает](#2-схема-как-всё-работает)
3. [Подготовка сервера](#3-подготовка-сервера)
4. [Установка программ на сервер](#4-установка-программ-на-сервер)
5. [Клонирование проекта](#5-клонирование-проекта)

**Настройка:** 6. [Генерация паролей и секретов](#6-генерация-паролей-и-секретов) 7. [Создание файла .env](#7-создание-файла-env) 8. [Настройка DNS (домены)](#8-настройка-dns-домены) 9. [Настройка Nginx (reverse proxy)](#9-настройка-nginx-reverse-proxy) 10. [SSL-сертификаты (HTTPS)](#10-ssl-сертификаты-https)

**Запуск:** 11. [Сборка и запуск Docker-контейнеров](#11-сборка-и-запуск-docker-контейнеров) 12. [Инициализация базы данных](#12-инициализация-базы-данных) 13. [Инициализация MinIO (хранилище файлов)](#13-инициализация-minio-хранилище-файлов) 14. [Проверка: всё ли работает](#14-проверка-всё-ли-работает)

**Защита и обслуживание:** 15. [Настройка файрвола (защита портов)](#15-настройка-файрвола-защита-портов) 16. [Мониторинг (Prometheus + Grafana)](#16-мониторинг-prometheus--grafana) 17. [Автоматическое резервное копирование](#17-автоматическое-резервное-копирование) 18. [CI/CD: автоматический деплой через GitHub](#18-cicd-автоматический-деплой-через-github)

**Справочник:** 19. [Обновление приложения](#19-обновление-приложения) 20. [Откат к предыдущей версии](#20-откат-к-предыдущей-версии) 21. [Устранение неполадок](#21-устранение-неполадок) 22. [AI-модуль (DALL-E + SEO)](#22-ai-модуль-dall-e--seo) 23. [Маппинг портов (все сервисы)](#23-маппинг-портов-все-сервисы) 24. [Docker: контекст сборки (для разработчиков)](#24-docker-контекст-сборки-для-разработчиков) 25. [Безопасность продакшена (hardening)](#25-безопасность-продакшена-hardening) 26. [Демо-данные и учётные записи](#26-демо-данные-и-учётные-записи) 27. [Полезные команды (шпаргалка)](#27-полезные-команды-шпаргалка) 28. [Чеклист продакшена](#28-чеклист-продакшена)

---

## 1. Что нам нужно (требования)

### Сервер

| Параметр | Минимум                  | Рекомендуется    |
| -------- | ------------------------ | ---------------- |
| CPU      | 2 vCPU                   | 4 vCPU           |
| RAM      | 4 GB                     | 8 GB             |
| Диск     | 40 GB SSD                | 80+ GB SSD       |
| ОС       | Ubuntu 22.04 / 24.04 LTS | Ubuntu 24.04 LTS |
| Сеть     | 100 Mbps                 | 1 Gbps           |

**Где арендовать сервер:**

- [Hetzner](https://hetzner.com) — Европа, от $4/мес
- [DigitalOcean](https://digitalocean.com) — от $6/мес
- [Timeweb Cloud](https://timeweb.cloud) — Россия/Казахстан, от ~2000 тг/мес
- [PS.kz](https://ps.kz) — Казахстан, локальные серверы

### Домен

Вам нужен домен (например `zakyat.kz`) с доступом к DNS-настройкам.

### Что должно быть на вашем компьютере

- SSH-клиент (на macOS/Linux уже есть, на Windows — [PuTTY](https://putty.org) или Windows Terminal)
- Браузер для проверки результата

---

## 2. Схема: как всё работает

```
        Пользователь (браузер)
              │
              ▼
    ┌─────────────────┐
    │   Nginx (:80/443)│  ← Принимает все запросы, раздаёт по адресам
    └────┬────────┬────┘
         │        │
         ▼        ▼
   ┌──────────┐  ┌──────────┐
   │  Web     │  │  API     │
   │ (Next.js)│  │ (NestJS) │  ← Приложения в Docker-контейнерах
   │  :3000   │  │  :3001   │
   └──────────┘  └──┬──┬──┬─┘
                    │  │  │
          ┌─────────┘  │  └────────┐
          ▼            ▼           ▼
   ┌──────────┐ ┌──────────┐ ┌─────────┐
   │PostgreSQL│ │  Redis   │ │  MinIO  │
   │  (БД)   │ │  (кэш)   │ │ (файлы) │
   │  :5432   │ │  :6379   │ │  :9000  │
   └──────────┘ └──────────┘ └─────────┘

   ┌──────────────────────────────────┐
   │  Мониторинг (опционально)       │
   │  Prometheus · Grafana · Loki    │
   └──────────────────────────────────┘
```

**Что за что отвечает:**

- **Nginx** — принимает запросы из интернета и направляет к нужному сервису
- **Web (Next.js)** — то, что видит пользователь (сайт)
- **API (NestJS)** — серверная логика (авторизация, статьи, файлы)
- **PostgreSQL** — база данных (все статьи, пользователи, настройки)
- **Redis** — быстрый кэш (ускоряет работу)
- **MinIO** — хранилище файлов (картинки, PDF, аватарки)
- **Prometheus + Grafana** — мониторинг (графики, алерты)

---

## 3. Подготовка сервера

### 3.1. Подключение к серверу

Откройте терминал и подключитесь:

```bash
ssh root@YOUR_SERVER_IP
```

> Замените `YOUR_SERVER_IP` на реальный IP-адрес вашего сервера (например `185.100.50.25`).

**Ожидаемый результат:** Вы увидите приглашение вида `root@server:~#`

### 3.2. Обновление системы

```bash
apt update && apt upgrade -y
```

> Эта команда скачивает и устанавливает все обновления безопасности. Занимает 1-3 минуты.

**Ожидаемый результат:** Последняя строка — `Processing triggers...` или подобная. Ошибок нет.

### 3.3. Установка базовых утилит

```bash
apt install -y curl wget git unzip htop nano ufw fail2ban
```

**Что мы установили:**

- `curl`, `wget` — скачивание файлов
- `git` — управление кодом
- `htop` — мониторинг нагрузки
- `nano` — текстовый редактор
- `ufw` — файрвол
- `fail2ban` — защита от перебора паролей

### 3.4. Создание пользователя (не работать под root!)

> Работать под `root` опасно — одна ошибка может сломать весь сервер.
> Создадим отдельного пользователя `deploy`.

```bash
adduser deploy
```

> Система попросит ввести пароль. Придумайте надёжный пароль и запомните его.
> Остальные поля (Full Name и т.д.) можно оставить пустыми — просто нажимайте Enter.

```bash
usermod -aG sudo deploy
```

> Даём пользователю `deploy` права администратора (sudo).

### 3.5. Настройка SSH-ключа для нового пользователя

```bash
mkdir -p /home/deploy/.ssh
cp ~/.ssh/authorized_keys /home/deploy/.ssh/
chown -R deploy:deploy /home/deploy/.ssh
chmod 700 /home/deploy/.ssh
chmod 600 /home/deploy/.ssh/authorized_keys
```

> Теперь можно будет подключаться к серверу как `ssh deploy@YOUR_SERVER_IP`.

### 3.6. Защита SSH

```bash
nano /etc/ssh/sshd_config
```

Найдите и измените эти строки (или добавьте в конец файла):

```
PermitRootLogin no
PasswordAuthentication no
PubkeyAuthentication yes
MaxAuthTries 3
```

> **Что это значит:**
>
> - `PermitRootLogin no` — нельзя заходить под root
> - `PasswordAuthentication no` — нельзя заходить по паролю (только по ключу)
> - `MaxAuthTries 3` — после 3 неудачных попыток — блокировка

Сохраните файл (`Ctrl+O`, `Enter`, `Ctrl+X`) и перезапустите SSH:

```bash
systemctl restart sshd
```

> **ВНИМАНИЕ:** Перед закрытием текущей сессии, откройте новый терминал и проверьте что можете подключиться как `deploy`:
>
> ```bash
> ssh deploy@YOUR_SERVER_IP
> ```
>
> Если всё ок — можно закрывать старую сессию.

### 3.7. Переключение на пользователя deploy

С этого момента все команды выполняем от имени `deploy`:

```bash
su - deploy
```

**Ожидаемый результат:** Приглашение изменится на `deploy@server:~$`

---

## 4. Установка программ на сервер

### 4.1. Docker

```bash
curl -fsSL https://get.docker.com | sh
```

> Установка занимает 1-2 минуты.

```bash
sudo usermod -aG docker deploy
newgrp docker
```

> Разрешаем пользователю `deploy` запускать Docker без `sudo`.

**Проверка:**

```bash
docker --version
docker compose version
```

**Ожидаемый результат:**

```
Docker version 27.x.x, build ...
Docker Compose version v2.x.x
```

> Если видите версии — Docker установлен. Если ошибка — перезайдите на сервер.

### 4.2. Nginx

```bash
sudo apt install -y nginx
sudo systemctl enable nginx
sudo systemctl start nginx
```

**Проверка:**

```bash
sudo systemctl status nginx
```

**Ожидаемый результат:** Строка `Active: active (running)` зелёным цветом.

### 4.3. Certbot (для SSL-сертификатов)

```bash
sudo apt install -y certbot python3-certbot-nginx
```

### 4.4. MinIO Client (управление файловым хранилищем)

```bash
curl -O https://dl.min.io/client/mc/release/linux-amd64/mc
chmod +x mc
sudo mv mc /usr/local/bin/
```

**Проверка:**

```bash
mc --version
```

**Ожидаемый результат:** `mc version RELEASE.2025-...`

---

## 5. Клонирование проекта

```bash
cd /home/deploy
git clone https://github.com/SayanRoor/egemen-platform.git
cd egemen-platform
```

**Проверка:**

```bash
ls -la
```

**Ожидаемый результат:** Список файлов проекта:

```
apps/
infrastructure/
packages/
package.json
pnpm-workspace.yaml
CLAUDE.md
EGEMEN_DEPLOY.md
...
```

---

## 6. Генерация паролей и секретов

> Каждый пароль и секрет должен быть уникальным и длинным.
> **Никогда** не используйте пароли из примеров!

Запустите эти команды — они сгенерируют случайные безопасные значения:

```bash
echo "=== СОХРАНИТЕ ЭТИ ЗНАЧЕНИЯ В НАДЁЖНОЕ МЕСТО ==="
echo ""
echo "JWT_SECRET=$(openssl rand -hex 32)"
echo "JWT_REFRESH_SECRET=$(openssl rand -hex 32)"
echo "DB_PASSWORD=$(openssl rand -base64 24 | tr -d '=/+')"
echo "MINIO_PASSWORD=$(openssl rand -base64 24 | tr -d '=/+')"
echo "GRAFANA_PASSWORD=$(openssl rand -base64 16 | tr -d '=/+')"
echo ""
echo "=== КОНЕЦ СЕКРЕТОВ ==="
```

**Ожидаемый результат** (значения будут другими):

```
=== СОХРАНИТЕ ЭТИ ЗНАЧЕНИЯ В НАДЁЖНОЕ МЕСТО ===

JWT_SECRET=a1b2c3d4e5f6...длинная строка...
JWT_REFRESH_SECRET=f6e5d4c3b2a1...длинная строка...
DB_PASSWORD=xYz123AbC456...
MINIO_PASSWORD=qWe789RtY012...
GRAFANA_PASSWORD=mNb345VcX678...

=== КОНЕЦ СЕКРЕТОВ ===
```

> **ВАЖНО:** Скопируйте все значения в блокнот или менеджер паролей.
> Эти значения понадобятся на следующем шаге.

---

## 7. Создание файла .env

### 7.1. Скопируйте шаблон

```bash
cp infrastructure/docker/.env.example infrastructure/docker/.env
```

### 7.2. Откройте файл для редактирования

```bash
nano infrastructure/docker/.env
```

### 7.3. Заполните значения

Замените все `CHANGE_ME_...` на значения из шага 6. Вот полный пример (замените значения на свои!):

```env
# ============================================================
# Docker Compose Environment Variables — Egemen Qazaqstan
# ============================================================

COMPOSE_PROJECT_NAME=modern

# ============================
# БАЗА ДАННЫХ (PostgreSQL)
# ============================
DB_USER=postgres
DB_PASSWORD=ВСТАВЬТЕ_СГЕНЕРИРОВАННЫЙ_DB_PASSWORD
DB_NAME=modern_db

# ============================
# JWT Authentication
# ============================
JWT_SECRET=ВСТАВЬТЕ_СГЕНЕРИРОВАННЫЙ_JWT_SECRET
JWT_EXPIRES_IN=15m
JWT_REFRESH_SECRET=ВСТАВЬТЕ_СГЕНЕРИРОВАННЫЙ_JWT_REFRESH_SECRET
JWT_REFRESH_EXPIRES_IN=7d

# ============================
# CORS (ваш домен!)
# ============================
CORS_ORIGIN=https://zakyat.kz

# ============================
# S3 / MinIO (хранилище файлов)
# ============================
MINIO_ROOT_USER=minioadmin
MINIO_ROOT_PASSWORD=ВСТАВЬТЕ_СГЕНЕРИРОВАННЫЙ_MINIO_PASSWORD
S3_BUCKET=uploads
S3_PUBLIC_URL=https://api.zakyat.kz/media

# ============================
# ФРОНТЕНД
# ============================
NEXT_PUBLIC_API_URL=https://api.zakyat.kz

# ============================
# ТЕНАНТ
# ============================
DEFAULT_TENANT_SLUG=demo

# ============================
# AI (OpenAI) — необязательно
# Без OPENAI_API_KEY всё работает, AI-функции просто отключены
# ============================
OPENAI_API_KEY=
OPENAI_ORG_ID=
OPENAI_PROJECT_ID=
AI_IMAGE_MODEL=dall-e-3
AI_CHAT_MODEL=gpt-4o-mini

# ============================
# МОНИТОРИНГ (Grafana)
# ============================
GRAFANA_USER=admin
GRAFANA_PASSWORD=ВСТАВЬТЕ_СГЕНЕРИРОВАННЫЙ_GRAFANA_PASSWORD
GRAFANA_ROOT_URL=https://grafana.zakyat.kz
```

Сохраните файл: `Ctrl+O`, `Enter`, `Ctrl+X`.

### 7.4. Проверка

```bash
cat infrastructure/docker/.env | grep -v '^#' | grep -v '^$' | head -5
```

**Ожидаемый результат:** Первые 5 непустых строк из вашего .env. Убедитесь что нет `CHANGE_ME` в значениях.

---

## 8. Настройка DNS (домены)

> DNS — это система, которая связывает доменное имя (zakyat.kz) с IP-адресом вашего сервера.
> Настройка DNS делается на сайте вашего регистратора доменов (например ps.kz, nic.kz, Cloudflare).

### 8.1. Какие записи нужно создать

Зайдите в панель управления доменом и создайте **A-записи**:

| Тип | Имя                     | Значение         | TTL  |
| --- | ----------------------- | ---------------- | ---- |
| A   | `@` (или `zakyat.kz`)   | `YOUR_SERVER_IP` | 3600 |
| A   | `www`                   | `YOUR_SERVER_IP` | 3600 |
| A   | `api`                   | `YOUR_SERVER_IP` | 3600 |
| A   | `grafana` (опционально) | `YOUR_SERVER_IP` | 3600 |

> Замените `YOUR_SERVER_IP` на реальный IP-адрес вашего сервера.

### 8.2. Проверка DNS (ждём 5-30 минут)

DNS-записи применяются не мгновенно. Проверяйте командой:

```bash
dig +short zakyat.kz
dig +short api.zakyat.kz
```

**Ожидаемый результат:** IP-адрес вашего сервера:

```
185.100.50.25
185.100.50.25
```

> Если результат пустой — DNS ещё не обновился. Подождите 10-30 минут и попробуйте снова.
> Некоторые провайдеры обновляют DNS до 24 часов, но обычно это 5-30 минут.

---

## 9. Настройка Nginx (reverse proxy)

> Nginx принимает запросы из интернета и направляет их к нашим Docker-контейнерам.
> Без Nginx сайт не будет доступен по домену.

### 9.1. Конфиг для основного сайта (zakyat.kz)

> **ВАЖНО:** Создаём конфиги **только с HTTP** (порт 80). SSL-блоки добавит certbot автоматически на шаге 10.
> Если добавить `listen 443 ssl` без сертификатов — Nginx не запустится!

> **ВАЖНО:** Используем `tee` с heredoc вместо `nano` — это исключает ошибки при вставке текста
> (nano может добавить лишние символы в начало файла при копировании).

```bash
sudo tee /etc/nginx/sites-available/zakyat.kz > /dev/null << 'EOF'
server {
    listen 80;
    server_name zakyat.kz www.zakyat.kz;

    client_max_body_size 50M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 90s;
    }

    location /_next/static/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_cache_valid 200 365d;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }
}
EOF
```

### 9.2. Конфиг для API (api.zakyat.kz)

```bash
sudo tee /etc/nginx/sites-available/api.zakyat.kz > /dev/null << 'EOF'
server {
    listen 80;
    server_name api.zakyat.kz;

    client_max_body_size 50M;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 90s;
    }

    location /media/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_cache_valid 200 365d;
        add_header Cache-Control "public, max-age=31536000, immutable";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
EOF
```

### 9.3. Конфиг для Grafana (опционально)

> Grafana — это панель мониторинга. Если не нужен мониторинг — пропустите этот шаг.

```bash
sudo tee /etc/nginx/sites-available/grafana.zakyat.kz > /dev/null << 'EOF'
server {
    listen 80;
    server_name grafana.zakyat.kz;

    location / {
        proxy_pass http://127.0.0.1:3002;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF
```

### 9.4. Активация конфигов

```bash
sudo ln -sf /etc/nginx/sites-available/zakyat.kz /etc/nginx/sites-enabled/
sudo ln -sf /etc/nginx/sites-available/api.zakyat.kz /etc/nginx/sites-enabled/
sudo ln -sf /etc/nginx/sites-available/grafana.zakyat.kz /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
```

### 9.5. Проверка конфигурации

```bash
sudo nginx -t
```

**Ожидаемый результат:**

```
nginx: the configuration file /etc/nginx/nginx.conf syntax is ok
nginx: configuration file /etc/nginx/nginx.conf test is successful
```

> Если видите ошибку — перечитайте файлы выше и проверьте синтаксис.

```bash
sudo systemctl reload nginx
```

---

## 10. SSL-сертификаты (HTTPS)

> SSL-сертификат шифрует соединение между пользователем и сервером.
> Без него браузер будет показывать предупреждение "Небезопасный сайт".
> Let's Encrypt выдаёт бесплатные сертификаты.

### 10.1. Получение сертификатов

> **ВАЖНО:** DNS из шага 8 уже должен работать! Проверьте командой `dig +short zakyat.kz`.
> **ВАЖНО:** Nginx должен быть запущен с HTTP-only конфигами (шаг 9). Certbot сам добавит SSL-блоки, редиректы HTTP→HTTPS, и пути к сертификатам в конфиги Nginx.

Все домены одной командой (включая Grafana):

```bash
sudo certbot --nginx -d zakyat.kz -d www.zakyat.kz -d api.zakyat.kz -d grafana.zakyat.kz
```

> Certbot спросит email — введите ваш email (для уведомлений об истечении).
> На вопрос о перенаправлении HTTP→HTTPS ответьте `2` (Redirect).

Если **без Grafana** (без мониторинга):

```bash
sudo certbot --nginx -d zakyat.kz -d www.zakyat.kz -d api.zakyat.kz
```

### 10.2. Проверка автопродления

```bash
sudo certbot renew --dry-run
```

**Ожидаемый результат:**

```
Congratulations, all simulated renewals succeeded
```

> Сертификаты будут автоматически продляться каждые 60 дней. Ничего делать не нужно.

### 10.3. Проверка HTTPS

```bash
curl -I https://zakyat.kz 2>/dev/null | head -3
```

**Ожидаемый результат:**

```
HTTP/2 502
```

> 502 — это нормально! Это значит Nginx работает и SSL настроен, но приложение ещё не запущено. Мы запустим его на следующем шаге.

---

## 11. Сборка и запуск Docker-контейнеров

### 11.1. Запуск инфраструктуры (БД, Redis, MinIO)

> Сначала запускаем базовые сервисы, от которых зависит приложение.

```bash
cd /home/deploy/egemen-platform

docker compose -f infrastructure/docker/docker-compose.prod.yml up -d postgres redis minio
```

**Ожидаемый результат:**

```
[+] Running 3/3
 ✔ Container modern_postgres  Started
 ✔ Container modern_redis     Started
 ✔ Container modern_minio     Started
```

### 11.2. Подождите 15 секунд

```bash
sleep 15
```

> Даём время базе данных на инициализацию.

### 11.3. Проверка что сервисы работают

```bash
docker compose -f infrastructure/docker/docker-compose.prod.yml ps
```

**Ожидаемый результат:** Все 3 сервиса в статусе `Up (healthy)`:

```
NAME              STATUS         PORTS
modern_minio      Up (healthy)   0.0.0.0:9000->9000/tcp, 0.0.0.0:9001->9001/tcp
modern_postgres   Up (healthy)   0.0.0.0:5432->5432/tcp
modern_redis      Up (healthy)   0.0.0.0:6379->6379/tcp
```

> Если статус `Up (health: starting)` — подождите ещё 30 секунд и проверьте снова.
> Если статус `Exited` — смотрите логи: `docker logs modern_postgres`

### 11.4. Сборка приложения

> Сборка занимает 5-15 минут (зависит от мощности сервера).

```bash
docker compose -f infrastructure/docker/docker-compose.prod.yml build api web
```

**Ожидаемый результат:** Много строк сборки, заканчивающихся:

```
=> exporting to image
=> => naming to docker.io/library/docker-api
=> exporting to image
=> => naming to docker.io/library/docker-web
```

> Если сборка падает с ошибкой `out of memory` — у сервера мало RAM.
> Решение: добавьте swap-файл (см. раздел [Устранение неполадок](#21-устранение-неполадок)).

### 11.5. Запуск приложения

```bash
docker compose -f infrastructure/docker/docker-compose.prod.yml up -d api web
```

**Ожидаемый результат:**

```
[+] Running 2/2
 ✔ Container modern_api  Started
 ✔ Container modern_web  Started
```

### 11.6. Проверка логов

```bash
docker logs modern_api --tail 20
```

**Ожидаемый результат:** Последние строки содержат:

```
Nest application successfully started
Application is running on: http://0.0.0.0:3000
Swagger documentation: http://0.0.0.0:3000/api/docs
```

```bash
docker logs modern_web --tail 10
```

**Ожидаемый результат:**

```
▲ Next.js ...
- Local: http://localhost:3000
✓ Ready in ...
```

---

## 12. Инициализация базы данных

### 12.1. Применение схемы базы данных

> Эта команда создаёт все таблицы в базе данных.

```bash
docker exec modern_api npx prisma db push --schema=./packages/db/prisma/schema.prisma
```

**Ожидаемый результат:**

```
Your database is now in sync with your Prisma schema.
```

### 12.2. Создание демо-данных (рекомендуется для первого раза)

> Создаёт демо-тенант, пользователей, рубрики, статьи.
> Можно пропустить, если хотите начать с чистой базы.

> **ВАЖНО:** Команда `npx prisma db seed` **не работает** в продакшен-контейнере,
> потому что для неё нужен `tsx` (devDependency), который не устанавливается в production.
> Используйте готовый CommonJS-скрипт `seed.cjs`:

```bash
# Копируем seed-скрипт в контейнер и запускаем
docker cp packages/db/prisma/seed.cjs modern_api:/app/seed.cjs
docker exec modern_api node /app/seed.cjs
```

**Ожидаемый результат:**

```
Starting database seed...
Created tenant: demo
Created 120 permissions
Created roles: Admin, User, Editor
Created 8 users
Created 6 rubrics
Created 10 news articles

Database seeded successfully!
Admin: admin@demo.com / Admin@12345678
Editor: editor@demo.com / Editor@12345678
User: user@demo.com / User@123456789
```

> Полный список демо-аккаунтов — в разделе [Демо-данные](#26-демо-данные-и-учётные-записи).

---

## 13. Инициализация MinIO (хранилище файлов)

> MinIO — это хранилище файлов (картинки, PDF). Нужно создать "бакет" (папку).

### 13.1. Подключение к MinIO

```bash
mc alias set prod http://localhost:9000 minioadmin ВАША_MINIO_PASSWORD
```

> Замените `ВАША_MINIO_PASSWORD` на пароль из шага 6 (тот же, что в `.env` как `MINIO_ROOT_PASSWORD`).

**Ожидаемый результат:**

```
Added `prod` successfully.
```

### 13.2. Создание бакета

```bash
mc mb prod/uploads
```

**Ожидаемый результат:**

```
Bucket created successfully `prod/uploads`.
```

### 13.3. Настройка публичного доступа для чтения

> Чтобы картинки статей были доступны в браузере.

```bash
mc anonymous set download prod/uploads
```

**Ожидаемый результат:**

```
Access permission for `prod/uploads` is set to `download`
```

### 13.4. Проверка

```bash
mc ls prod/
```

**Ожидаемый результат:**

```
[2026-02-12 12:00:00 UTC]     0B uploads/
```

---

## 14. Проверка: всё ли работает

### 14.1. Проверка API

```bash
curl -s http://localhost:3001/health | python3 -m json.tool
```

**Ожидаемый результат:**

```json
{
    "status": "ok",
    ...
}
```

### 14.2. Проверка фронтенда

```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000
```

**Ожидаемый результат:** `200`

### 14.3. Проверка через домен (если DNS настроен)

```bash
curl -s -o /dev/null -w "%{http_code}" https://zakyat.kz
```

**Ожидаемый результат:** `200`

```bash
curl -s https://api.zakyat.kz/health | python3 -m json.tool
```

**Ожидаемый результат:** JSON с `"status": "ok"`.

### 14.4. Проверка Swagger (документация API)

Откройте в браузере: `https://api.zakyat.kz/api/docs`

**Ожидаемый результат:** Интерактивная документация API с списком всех эндпоинтов.

### 14.5. Проверка сайта

Откройте в браузере: `https://zakyat.kz`

**Ожидаемый результат:** Главная страница платформы.

### 14.6. Проверка входа

1. Откройте `https://zakyat.kz/login` (или перейдите через интерфейс)
2. Введите: `admin@demo.com` / `Admin@12345678`
3. Нажмите "Войти"

**Ожидаемый результат:** Перенаправление в дашборд.

> Если что-то не работает — переходите к разделу [Устранение неполадок](#21-устранение-неполадок).

---

## 15. Настройка файрвола (защита портов)

> Файрвол блокирует все порты кроме необходимых.
> Без файрвола любой может подключиться к базе данных напрямую!

```bash
# Политика по умолчанию: запретить все входящие
sudo ufw default deny incoming
sudo ufw default allow outgoing

# Разрешить SSH (без этого потеряете доступ!)
sudo ufw allow 22/tcp

# Разрешить HTTP и HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Включить файрвол
sudo ufw enable
```

> На вопрос `Command may disrupt existing SSH connections. Proceed with operation (y|n)?` ответьте `y`.

**Проверка:**

```bash
sudo ufw status verbose
```

**Ожидаемый результат:**

```
Status: active

To                         Action      From
--                         ------      ----
22/tcp                     ALLOW IN    Anywhere
80/tcp                     ALLOW IN    Anywhere
443/tcp                    ALLOW IN    Anywhere
```

> **ВАЖНО:** Порты 3000, 3001, 5432, 6379, 9000, 9001 НЕ открыты наружу — они доступны только через Nginx.

### Защита от перебора паролей (fail2ban)

```bash
sudo nano /etc/fail2ban/jail.local
```

Вставьте:

```ini
[sshd]
enabled = true
port = 22
maxretry = 3
bantime = 3600
findtime = 600

[nginx-http-auth]
enabled = true
```

```bash
sudo systemctl enable fail2ban
sudo systemctl restart fail2ban
```

> Теперь после 3 неудачных попыток входа IP-адрес блокируется на 1 час.

---

## 16. Мониторинг (Prometheus + Grafana)

> Мониторинг — опциональный, но настоятельно рекомендуется для продакшена.
> Позволяет видеть графики нагрузки, получать алерты при проблемах.

### 16.1. Запуск стека мониторинга

```bash
cd /home/deploy/egemen-platform

docker compose -f infrastructure/docker/docker-compose.prod.yml up -d \
  prometheus grafana loki promtail alertmanager \
  node-exporter postgres-exporter redis-exporter
```

**Ожидаемый результат:** 7 контейнеров запущены.

### 16.2. Проверка

```bash
docker compose -f infrastructure/docker/docker-compose.prod.yml ps
```

Все сервисы должны быть в статусе `Up`.

### 16.3. Вход в Grafana

Откройте в браузере: `https://grafana.zakyat.kz`

- Логин: `admin`
- Пароль: тот, что вы сгенерировали в шаге 6 (GRAFANA_PASSWORD)

### 16.4. Что мониторится

| Метрика         | Описание                                |
| --------------- | --------------------------------------- |
| CPU/RAM сервера | Нагрузка на процессор и память          |
| PostgreSQL      | Активные подключения, размер БД         |
| Redis           | Использование памяти, количество ключей |
| MinIO           | Доступность хранилища                   |
| API             | Время ответа, количество ошибок 5xx     |

### 16.5. Уже настроенные дашборды

В Grafana уже предустановлены 2 дашборда:

- **API Dashboard** — метрики API (время ответа, ошибки)
- **Overview Dashboard** — общие метрики сервера

---

## 17. Автоматическое резервное копирование

> **Правило: если вы не проверяли восстановление — бэкапа не существует.**

### 17.1. Создание скрипта бэкапа

```bash
nano /home/deploy/backup.sh
```

Вставьте:

```bash
#!/bin/bash
set -euo pipefail

# === НАСТРОЙКИ ===
BACKUP_DIR="/home/deploy/backups"
DATE=$(date +%Y%m%d_%H%M%S)
RETENTION_DAYS=14
COMPOSE_FILE="/home/deploy/egemen-platform/infrastructure/docker/docker-compose.prod.yml"

mkdir -p "$BACKUP_DIR"

echo "[$(date)] Начало резервного копирования..."

# 1. Бэкап PostgreSQL
echo "[$(date)] Копирование базы данных..."
docker exec modern_postgres pg_dump \
  -U postgres \
  -d modern_db \
  --format=custom \
  --compress=9 \
  > "$BACKUP_DIR/db_$DATE.dump"

DB_SIZE=$(du -h "$BACKUP_DIR/db_$DATE.dump" | cut -f1)
echo "[$(date)] БД скопирована: db_$DATE.dump ($DB_SIZE)"

# 2. Бэкап MinIO (файлы)
echo "[$(date)] Копирование файлов MinIO..."
mc mirror prod/uploads "$BACKUP_DIR/uploads_$DATE/" --quiet 2>/dev/null || true
echo "[$(date)] MinIO скопирован"

# 3. Удаление старых бэкапов
echo "[$(date)] Удаление бэкапов старше $RETENTION_DAYS дней..."
find "$BACKUP_DIR" -name "db_*.dump" -mtime +$RETENTION_DAYS -delete 2>/dev/null || true
find "$BACKUP_DIR" -maxdepth 1 -name "uploads_*" -type d -mtime +$RETENTION_DAYS -exec rm -rf {} + 2>/dev/null || true

# 4. Итоговый размер
TOTAL_SIZE=$(du -sh "$BACKUP_DIR" | cut -f1)
echo "[$(date)] Резервное копирование завершено. Общий размер: $TOTAL_SIZE"
```

```bash
chmod +x /home/deploy/backup.sh
```

### 17.2. Тестовый запуск

```bash
/home/deploy/backup.sh
```

**Ожидаемый результат:**

```
[...] Начало резервного копирования...
[...] Копирование базы данных...
[...] БД скопирована: db_20260212_120000.dump (1.2M)
[...] Копирование файлов MinIO...
[...] MinIO скопирован
[...] Удаление бэкапов старше 14 дней...
[...] Резервное копирование завершено. Общий размер: 1.5M
```

### 17.3. Автоматический запуск каждый день в 3:00

```bash
crontab -e
```

> Если спросит какой редактор — выберите `1` (nano).

Добавьте в конец файла:

```
0 3 * * * /home/deploy/backup.sh >> /home/deploy/backups/backup.log 2>&1
```

Сохраните: `Ctrl+O`, `Enter`, `Ctrl+X`.

**Проверка:**

```bash
crontab -l
```

**Ожидаемый результат:** Строка с `0 3 * * * /home/deploy/backup.sh ...`

### 17.4. Восстановление из бэкапа

> Если что-то пошло не так и нужно восстановить данные:

```bash
# 1. Посмотреть доступные бэкапы
ls -la /home/deploy/backups/db_*.dump

# 2. Остановить приложение
cd /home/deploy/egemen-platform
docker compose -f infrastructure/docker/docker-compose.prod.yml stop api web

# 3. Восстановить базу данных (замените ФАЙЛ на нужный)
docker exec -i modern_postgres pg_restore \
  -U postgres \
  -d modern_db \
  --clean \
  --if-exists \
  < /home/deploy/backups/db_YYYYMMDD_HHMMSS.dump

# 4. Восстановить файлы MinIO (если нужно)
mc mirror /home/deploy/backups/uploads_YYYYMMDD_HHMMSS/ prod/uploads --overwrite

# 5. Запустить приложение
docker compose -f infrastructure/docker/docker-compose.prod.yml up -d api web

# 6. Проверить
curl -s http://localhost:3001/health | python3 -m json.tool
```

---

## 18. CI/CD: автоматический деплой через GitHub

> CI/CD позволяет автоматически обновлять сервер при пуше кода в GitHub.

### 18.1. Подготовка SSH-ключа для GitHub Actions

На сервере:

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f /home/deploy/.ssh/github_actions -N ""
```

```bash
cat /home/deploy/.ssh/github_actions.pub >> /home/deploy/.ssh/authorized_keys
```

```bash
cat /home/deploy/.ssh/github_actions
```

> Скопируйте содержимое приватного ключа (от `-----BEGIN` до `-----END`).

### 18.2. Настройка секретов в GitHub

1. Откройте репозиторий: `https://github.com/SayanRoor/egemen-platform`
2. Перейдите: **Settings** → **Secrets and variables** → **Actions**
3. Нажмите **New repository secret** и добавьте:

| Имя секрета      | Значение                           |
| ---------------- | ---------------------------------- |
| `DEPLOY_HOST`    | IP-адрес сервера                   |
| `DEPLOY_USER`    | `deploy`                           |
| `DEPLOY_SSH_KEY` | Приватный ключ из предыдущего шага |

### 18.3. Workflow файл уже существует

В проекте уже есть `.github/workflows/pipeline.yml`:

- При пуше в `main` → автоматический деплой на продакшен
- При пуше в `staging` → автоматический деплой на стейджинг

### 18.4. Альтернатива: ручной деплой-скрипт через SSH

Если не хотите использовать GitHub Actions, создайте workflow для деплоя через SSH:

```bash
nano /home/deploy/egemen-platform/.github/workflows/deploy-ssh.yml
```

```yaml
name: Deploy via SSH

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to server
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.DEPLOY_HOST }}
          username: ${{ secrets.DEPLOY_USER }}
          key: ${{ secrets.DEPLOY_SSH_KEY }}
          script: |
            cd /home/deploy/egemen-platform
            git pull origin main
            docker compose -f infrastructure/docker/docker-compose.prod.yml build --no-cache api web
            docker compose -f infrastructure/docker/docker-compose.prod.yml up -d api web
            docker exec modern_api npx prisma db push --schema=./packages/db/prisma/schema.prisma 2>/dev/null || true
            docker image prune -f --filter "until=72h"
            echo "Deploy completed at $(date)"
```

---

## 19. Обновление приложения

### Ручное обновление (5 команд)

```bash
cd /home/deploy/egemen-platform

# 1. Получить последние изменения
git pull origin main

# 2. Пересобрать образы
docker compose -f infrastructure/docker/docker-compose.prod.yml build --no-cache api web

# 3. Перезапустить
docker compose -f infrastructure/docker/docker-compose.prod.yml up -d api web

# 4. Применить миграции БД (если были изменения в схеме)
docker exec modern_api npx prisma db push --schema=./packages/db/prisma/schema.prisma

# 5. Очистка старых образов (освобождает место)
docker image prune -f --filter "until=72h"
```

**Проверка:**

```bash
curl -s https://api.zakyat.kz/health | python3 -m json.tool
```

---

## 20. Откат к предыдущей версии

> Если после обновления что-то сломалось:

```bash
cd /home/deploy/egemen-platform

# 1. Посмотреть историю (найти нужный коммит)
git log --oneline -10

# 2. Вернуться к нужному коммиту (замените HASH)
git checkout HASH

# 3. Пересобрать и перезапустить
docker compose -f infrastructure/docker/docker-compose.prod.yml build --no-cache api web
docker compose -f infrastructure/docker/docker-compose.prod.yml up -d api web

# 4. Проверить
curl -s https://api.zakyat.kz/health | python3 -m json.tool
```

> Когда исправите проблему — вернитесь на main: `git checkout main`

---

## 21. Устранение неполадок

### Сайт не открывается (502 Bad Gateway)

**Причина:** Nginx работает, но приложение не запущено или упало.

```bash
# Проверить что контейнеры работают
docker ps

# Проверить логи API
docker logs modern_api --tail 50

# Проверить логи Web
docker logs modern_web --tail 50

# Перезапустить
docker compose -f infrastructure/docker/docker-compose.prod.yml restart api web
```

### Сайт не открывается (connection refused)

**Причина:** Nginx не работает.

```bash
sudo systemctl status nginx
sudo systemctl restart nginx
sudo nginx -t  # Проверка конфигурации
```

### Не открывается по HTTPS

**Причина:** SSL-сертификат не настроен.

```bash
# Проверить сертификат
sudo certbot certificates

# Переполучить
sudo certbot --nginx -d zakyat.kz -d www.zakyat.kz -d api.zakyat.kz
```

### БД недоступна (API показывает ошибки подключения)

```bash
# Проверить контейнер PostgreSQL
docker exec modern_postgres pg_isready -U postgres

# Если ответ "accepting connections" — проблема в приложении
# Если ошибка — перезапустить:
docker compose -f infrastructure/docker/docker-compose.prod.yml restart postgres

# Подождать 10 секунд, затем перезапустить API
sleep 10
docker compose -f infrastructure/docker/docker-compose.prod.yml restart api
```

### MinIO: файлы не загружаются

```bash
# Проверить MinIO
docker logs modern_minio --tail 20

# Проверить бакет
mc ls prod/uploads/ 2>/dev/null

# Если ошибка "alias not found" — пересоздать alias
mc alias set prod http://localhost:9000 minioadmin ВАША_MINIO_PASSWORD

# Если бакет не существует
mc mb prod/uploads
mc anonymous set download prod/uploads
```

### Нехватка оперативной памяти при сборке

> Docker-сборка требует ~2GB RAM. Если сервер с 2GB — добавьте swap.

```bash
# Создание swap-файла (4GB)
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile

# Сделать постоянным (после перезагрузки)
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Проверка
free -h
```

**Ожидаемый результат:** Строка `Swap:` показывает 4.0G.

### Нехватка дискового пространства

```bash
# Проверка
df -h

# Очистка Docker (неиспользуемые образы, контейнеры, тома)
docker system prune -a

# Очистка старых бэкапов
find /home/deploy/backups -mtime +7 -delete

# Очистка логов системы
sudo journalctl --vacuum-size=100M
```

### Высокая нагрузка на CPU/RAM

```bash
# Проверить какой контейнер потребляет ресурсы
docker stats --no-stream

# Проверить системные ресурсы
htop

# Перезапустить проблемный сервис
docker compose -f infrastructure/docker/docker-compose.prod.yml restart api
```

### Контейнер постоянно перезапускается

```bash
# Посмотреть причину
docker logs modern_api --tail 100

# Типичные причины:
# - Неправильные переменные в .env
# - БД недоступна
# - Порт уже занят
```

### Ошибка "port already in use"

```bash
# Найти что занимает порт (например 3000)
sudo lsof -i :3000

# Если это другой процесс — остановить его
sudo kill -9 PID
```

### Nginx: "unknown directive kserver" или "no ssl_certificate defined"

**Причина 1 — `kserver`:** При вставке текста через `nano`, лишние символы попали в начало файла.
**Решение:** Не используйте `nano` для вставки конфигов. Используйте `tee` с heredoc (см. раздел 9).

```bash
# Проверить первые символы файла:
head -1 /etc/nginx/sites-available/api.zakyat.kz

# Если видите "kserver" или другой мусор перед "server" — перезаписать через tee (раздел 9)
```

**Причина 2 — `no ssl_certificate`:** В конфиге есть `listen 443 ssl`, но сертификат ещё не получен.
**Решение:** Создавайте конфиги **только с HTTP** (порт 80). Certbot на шаге 10 сам добавит SSL-блоки.

### Seed: "prisma db seed" не работает в контейнере

**Причина:** `prisma db seed` запускает `seed.ts` через `tsx`, но `tsx` — devDependency, не установленный в production-контейнере.
**Решение:** Используйте CommonJS-скрипт `seed.cjs`:

```bash
docker cp packages/db/prisma/seed.cjs modern_api:/app/seed.cjs
docker exec modern_api node /app/seed.cjs
```

### API: "Cannot find module bcrypt"

**Причина:** `bcrypt` — нативный C++ модуль, требующий компиляции. На Alpine Linux в Docker может не собраться.
**Решение:** В проекте уже заменён на `bcryptjs` (чистый JavaScript). Если ошибка всё ещё появляется — пересоберите контейнер:

```bash
docker compose -f infrastructure/docker/docker-compose.prod.yml build --no-cache api
docker compose -f infrastructure/docker/docker-compose.prod.yml up -d api
```

### Web: "Error fetching branding: fetch failed"

**Причина:** Фронтенд не может достучаться до API. Переменная `NEXT_PUBLIC_API_URL` вшивается при сборке Docker-образа.
**Решение:** Убедитесь что в `.env` правильный `NEXT_PUBLIC_API_URL=https://api.zakyat.kz` и **пересоберите** web:

```bash
docker compose -f infrastructure/docker/docker-compose.prod.yml build --no-cache web
docker compose -f infrastructure/docker/docker-compose.prod.yml up -d web
```

### Docker Compose: команда "up -d api web" не работает

**Причина:** Если команда разбита на две строки в терминале, shell выполнит только `up -d api`, а `web` будет отдельной командой (ошибка).
**Решение:** Всегда пишите `docker compose ... up -d api web` **в одну строку**.

---

## 22. AI-модуль (DALL-E + SEO)

> AI-модуль позволяет генерировать картинки для статей (DALL-E 3)
> и автоматически создавать SEO-метаданные (GPT-4o-mini).
> Модуль **полностью опционален** — без `OPENAI_API_KEY` всё работает, AI просто отключён.

### 22.1. Как включить

1. Получите API-ключ на [platform.openai.com](https://platform.openai.com)
2. Добавьте в `.env`:

```env
OPENAI_API_KEY=sk-ваш-ключ-здесь
```

3. Перезапустите API:

```bash
docker compose -f infrastructure/docker/docker-compose.prod.yml restart api
```

### 22.2. API-эндпоинты

| Метод  | Путь                          | Описание                      | Лимит           |
| ------ | ----------------------------- | ----------------------------- | --------------- |
| `POST` | `/ai/generate-image`          | Генерация картинки для статьи | 3 запроса/мин   |
| `POST` | `/ai/generate-seo`            | Автогенерация SEO-полей       | 10 запросов/мин |
| `GET`  | `/ai/image-status/:articleId` | Статус генерации              | —               |

### 22.3. Как это работает

**Генерация изображений:**

1. В редакторе новости вводите промпт (описание картинки, можно на казахском)
2. API вызывает DALL-E 3 → получает изображение
3. Изображение сохраняется в MinIO/S3
4. Устанавливается как главная картинка статьи
5. Ограничение: 1 AI-изображение на статью

**SEO автогенерация:**

1. Нажимаете кнопку "AI SEO жасау" в редакторе
2. API отправляет заголовок и текст статьи в GPT-4o-mini
3. Получаете: metaTitle, metaDescription, metaKeywords

### 22.4. Стоимость

| Операция                            | Примерная стоимость |
| ----------------------------------- | ------------------- |
| 1 изображение (DALL-E 3, 1792x1024) | ~$0.08              |
| 1 SEO-генерация (GPT-4o-mini)       | ~$0.001             |

### 22.5. Проверка

```bash
# Без API-ключа вернёт 503
curl -s https://api.zakyat.kz/ai/generate-seo | python3 -m json.tool
```

---

## 23. Маппинг портов (все сервисы)

### Продакшен (docker-compose.prod.yml)

| Сервис        | Порт контейнера | Порт хоста | Внешний доступ                    |
| ------------- | --------------- | ---------- | --------------------------------- |
| Web (Next.js) | 3000            | 3000       | Через Nginx → `zakyat.kz`         |
| API (NestJS)  | 3000            | 3001       | Через Nginx → `api.zakyat.kz`     |
| PostgreSQL    | 5432            | 5432       | Только localhost                  |
| Redis         | 6379            | 6379       | Только localhost                  |
| MinIO API     | 9000            | 9000       | Только localhost                  |
| MinIO Console | 9001            | 9001       | Только localhost                  |
| Prometheus    | 9090            | 9090       | Только localhost                  |
| Grafana       | 3000            | 3002       | Через Nginx → `grafana.zakyat.kz` |
| Loki          | 3100            | 3100       | Только localhost                  |
| Alertmanager  | 9093            | 9093       | Только localhost                  |

### Разработка (docker-compose.dev.yml)

| Сервис        | Порт           |
| ------------- | -------------- |
| Web (Next.js) | localhost:3002 |
| API (NestJS)  | localhost:8000 |
| PostgreSQL    | localhost:5435 |
| Redis         | localhost:6380 |
| MinIO API     | localhost:9000 |
| MinIO Console | localhost:9001 |

> В продакшене порты инфраструктуры (5432, 6379, 9000) НЕ должны быть доступны из интернета — их закрывает файрвол (шаг 15).

---

## 24. Docker: контекст сборки (для разработчиков)

> Этот раздел для разработчиков, которые модифицируют Dockerfile.

Dockerfiles используют **корень монорепозитория** как контекст сборки:

```yaml
# docker-compose.prod.yml
api:
  build:
    context: ../.. # Корень проекта
    dockerfile: apps/api/Dockerfile # Путь к Dockerfile
web:
  build:
    context: ../..
    dockerfile: apps/web/Dockerfile
    args:
      NEXT_PUBLIC_API_URL: https://api.zakyat.kz
```

**Почему корень, а не директория приложения?**

- Потому что Dockerfile нужен доступ к `pnpm-workspace.yaml`, `pnpm-lock.yaml`, и `packages/*`
- Docker не может обращаться к файлам выше контекста сборки

**Ручная сборка без docker-compose:**

```bash
cd /home/deploy/egemen-platform

# API
docker build -f apps/api/Dockerfile -t modern-api:latest .

# Web
docker build -f apps/web/Dockerfile \
  --build-arg NEXT_PUBLIC_API_URL=https://api.zakyat.kz \
  -t modern-web:latest .
```

---

## 25. Безопасность продакшена (hardening)

### 25.1. Привязка портов к localhost

> В `docker-compose.prod.yml` инфраструктурные порты уже привязаны.
> Но если вы изменяли файл — убедитесь:

```yaml
postgres:
  ports:
    - '127.0.0.1:5432:5432' # Только localhost
redis:
  ports:
    - '127.0.0.1:6379:6379'
minio:
  ports:
    - '127.0.0.1:9000:9000'
    - '127.0.0.1:9001:9001'
```

### 25.2. Ротация JWT-секретов

> Рекомендуется менять секреты раз в 3-6 месяцев.
> После смены — все текущие сессии пользователей сбросятся.

```bash
# 1. Сгенерировать новый секрет
NEW_SECRET=$(openssl rand -hex 32)
echo "New JWT_SECRET=$NEW_SECRET"

# 2. Обновить .env файл
nano /home/deploy/egemen-platform/infrastructure/docker/.env
# Заменить значение JWT_SECRET

# 3. Перезапустить API
docker compose -f infrastructure/docker/docker-compose.prod.yml restart api
```

### 25.3. Автоматические обновления безопасности ОС

```bash
sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure --priority=low unattended-upgrades
```

> Выберите `Yes` — система будет автоматически устанавливать обновления безопасности.

### 25.4. Ресурсные лимиты контейнеров

Уже настроены в `docker-compose.prod.yml`:

- API: максимум 2 CPU, 2 GB RAM
- Web: максимум 1 CPU, 1 GB RAM

Если нужно изменить:

```yaml
deploy:
  resources:
    limits:
      cpus: '4' # Максимум CPU
      memory: 4G # Максимум RAM
```

---

## 26. Демо-данные и учётные записи

> Создаются командой `npx prisma db seed` (шаг 12.2).

### Пользователи

| Email             | Пароль            | Роль   | Описание               |
| ----------------- | ----------------- | ------ | ---------------------- |
| `admin@demo.com`  | `Admin@12345678`  | Admin  | Полный доступ ко всему |
| `editor@demo.com` | `Editor@12345678` | Editor | Управление контентом   |
| `user@demo.com`   | `User@123456789`  | User   | Базовый доступ         |
| `aigul@demo.com`  | `Author@12345678` | Editor | Журналист              |
| `yerbol@demo.com` | `Author@12345678` | Editor | Журналист              |
| `dana@demo.com`   | `Author@12345678` | Editor | Журналист              |
| `arman@demo.com`  | `Author@12345678` | Editor | Журналист              |
| `zhanar@demo.com` | `Author@12345678` | Editor | Журналист              |

### Роли и права

| Роль       | Права                                                          |
| ---------- | -------------------------------------------------------------- |
| **Admin**  | Всё (108 разрешений)                                           |
| **Editor** | Создание/редактирование новостей, рубрик, комментариев, файлов |
| **User**   | Чтение, загрузка файлов                                        |

### Контент

- 6 рубрик: Саясат, Экономика, Мәдениет, Спорт, Технология, Шолу
- 29 опубликованных статей + 2 черновика
- 4 PDF-выпуска

### Тенант

- Название: `Demo Company`
- Slug: `demo`
- План: `PROFESSIONAL`

> **ВАЖНО для продакшена:** После запуска обязательно смените пароли демо-пользователей или удалите ненужных!

---

## 27. Полезные команды (шпаргалка)

### Управление сервисами

```bash
# Переменная для удобства (добавьте в ~/.bashrc)
alias dc="docker compose -f /home/deploy/egemen-platform/infrastructure/docker/docker-compose.prod.yml"

# Статус всех контейнеров
dc ps

# Логи конкретного сервиса (последние 50 строк, в реальном времени)
dc logs -f --tail 50 api
dc logs -f --tail 50 web
dc logs -f --tail 50 postgres

# Перезапуск конкретного сервиса
dc restart api
dc restart web

# Остановить всё
dc down

# Запустить всё
dc up -d

# Пересобрать и перезапустить
dc build --no-cache api web && dc up -d api web
```

### База данных

```bash
# Подключиться к PostgreSQL
docker exec -it modern_postgres psql -U postgres -d modern_db

# Популярные SQL-запросы:
# - Количество пользователей:
docker exec modern_postgres psql -U postgres -d modern_db -c "SELECT COUNT(*) FROM \"User\";"

# - Количество новостей:
docker exec modern_postgres psql -U postgres -d modern_db -c "SELECT COUNT(*) FROM \"News\";"

# - Размер базы данных:
docker exec modern_postgres psql -U postgres -d modern_db -c "SELECT pg_size_pretty(pg_database_size('modern_db'));"
```

### Мониторинг нагрузки

```bash
# Ресурсы Docker-контейнеров (в реальном времени)
docker stats

# Системные ресурсы
htop

# Место на диске
df -h

# Размер бэкапов
du -sh /home/deploy/backups/
```

### Быстрая диагностика

```bash
# Всё ли работает? (одна команда)
echo "=== API ===" && curl -s http://localhost:3001/health | python3 -m json.tool 2>/dev/null || echo "API DOWN" && echo "=== WEB ===" && curl -s -o /dev/null -w "HTTP %{http_code}\n" http://localhost:3000 && echo "=== Docker ===" && docker ps --format "table {{.Names}}\t{{.Status}}" && echo "=== Disk ===" && df -h / | tail -1
```

---

## 28. Чеклист продакшена

> Пройдитесь по этому списку после завершения деплоя.

### Безопасность

- [ ] SSH: отключён root-логин, только ключи
- [ ] UFW: открыты только порты 22, 80, 443
- [ ] fail2ban настроен и запущен
- [ ] SSL-сертификаты установлены и автопродляются
- [ ] JWT-секреты сгенерированы (не дефолтные!)
- [ ] Пароль БД сгенерирован (не `postgres`!)
- [ ] Пароль MinIO сгенерирован (не `minioadmin`!)
- [ ] `.env` файлы не в Git (проверить: `git status`)
- [ ] Пароли демо-пользователей изменены

### Инфраструктура

- [ ] PostgreSQL работает (healthcheck зелёный)
- [ ] Redis работает (healthcheck зелёный)
- [ ] MinIO работает, бакет `uploads` создан
- [ ] Nginx настроен как reverse proxy
- [ ] Health checks проходят

### Приложение

- [ ] Сайт открывается: `https://zakyat.kz`
- [ ] API отвечает: `https://api.zakyat.kz/health`
- [ ] Swagger работает: `https://api.zakyat.kz/api/docs`
- [ ] Авторизация работает (login/logout)
- [ ] Загрузка файлов работает
- [ ] CORS настроен на правильный домен

### Мониторинг

- [ ] Grafana доступна: `https://grafana.zakyat.kz`
- [ ] Дашборды показывают данные
- [ ] Алерты настроены (CPU > 80%, диск > 90%)

### Резервное копирование

- [ ] Cron-задание настроено (ежедневно в 3:00)
- [ ] Тестовый бэкап прошёл успешно
- [ ] Тестовое восстановление проведено!
- [ ] Бэкапы хранятся минимум 14 дней

### DNS

- [ ] `zakyat.kz` → IP сервера
- [ ] `www.zakyat.kz` → IP сервера
- [ ] `api.zakyat.kz` → IP сервера
- [ ] `grafana.zakyat.kz` → IP сервера (если используется)

---

## Быстрый старт (все команды одним блоком)

> Для опытных пользователей — весь деплой в одном блоке.
> Замените значения в CAPS на свои.

```bash
# === ПОДГОТОВКА СЕРВЕРА ===
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl wget git nginx certbot python3-certbot-nginx ufw fail2ban
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER && newgrp docker
curl -O https://dl.min.io/client/mc/release/linux-amd64/mc && chmod +x mc && sudo mv mc /usr/local/bin/

# === КЛОНИРОВАНИЕ ===
cd /home/deploy
git clone https://github.com/SayanRoor/egemen-platform.git && cd egemen-platform

# === СЕКРЕТЫ ===
cp infrastructure/docker/.env.example infrastructure/docker/.env
nano infrastructure/docker/.env   # Заполнить все значения

# === NGINX (HTTP-only, certbot добавит SSL) ===
# Создать конфиги через tee (см. раздел 9), затем:
sudo ln -sf /etc/nginx/sites-available/zakyat.kz /etc/nginx/sites-enabled/
sudo ln -sf /etc/nginx/sites-available/api.zakyat.kz /etc/nginx/sites-enabled/
sudo ln -sf /etc/nginx/sites-available/grafana.zakyat.kz /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# === SSL (certbot автоматически добавит SSL-блоки и редиректы) ===
sudo certbot --nginx -d zakyat.kz -d www.zakyat.kz -d api.zakyat.kz -d grafana.zakyat.kz

# === СБОРКА И ЗАПУСК ===
docker compose -f infrastructure/docker/docker-compose.prod.yml up -d postgres redis minio
sleep 15
docker compose -f infrastructure/docker/docker-compose.prod.yml build api web
docker compose -f infrastructure/docker/docker-compose.prod.yml up -d api web

# === ИНИЦИАЛИЗАЦИЯ БД ===
docker exec modern_api npx prisma db push --schema=./packages/db/prisma/schema.prisma
# Seed: используем seed.cjs (prisma db seed не работает без tsx)
docker cp packages/db/prisma/seed.cjs modern_api:/app/seed.cjs
docker exec modern_api node /app/seed.cjs

# === ИНИЦИАЛИЗАЦИЯ MINIO ===
mc alias set prod http://localhost:9000 minioadmin MINIO_PASSWORD
mc mb prod/uploads && mc anonymous set download prod/uploads

# === ФАЙРВОЛ ===
sudo ufw allow 22,80,443/tcp && sudo ufw --force enable

# === ПРОВЕРКА ===
curl -s https://api.zakyat.kz/health | python3 -m json.tool
curl -s -o /dev/null -w "%{http_code}\n" https://zakyat.kz
echo "Деплой завершён!"
```

---

**Последнее обновление:** 2026-02-13
**Репозиторий:** [github.com/SayanRoor/egemen-platform](https://github.com/SayanRoor/egemen-platform)
