# Деплой ClaudeProj — Полное руководство

> Пошаговая инструкция по развёртыванию платформы на VPS сервере Ubuntu 24.
> Каждый шаг содержит команду, объяснение и ожидаемый результат.
> Если что-то пошло не так — смотрите раздел [Устранение неполадок](#21-устранение-неполадок).

---

## Содержание

**Подготовка:**

1. [Что нам нужно (требования)](#1-что-нам-нужно-требования)
2. [Схема: как всё работает](#2-схема-как-всё-работает)
3. [Подготовка сервера (автоматически)](#3-подготовка-сервера-автоматически)
4. [Клонирование проекта](#4-клонирование-проекта)

**Настройка:**

5. [Генерация паролей и секретов](#5-генерация-паролей-и-секретов)
6. [Создание файла .env](#6-создание-файла-env)
7. [Настройка DNS (домены)](#7-настройка-dns-домены)

**Запуск:**

8. [SSL-сертификаты (HTTPS)](#8-ssl-сертификаты-https)
9. [Сборка и запуск Docker-контейнеров](#9-сборка-и-запуск-docker-контейнеров)
10. [Инициализация базы данных](#10-инициализация-базы-данных)
11. [Проверка: всё ли работает](#11-проверка-всё-ли-работает)

**Обслуживание:**

12. [Резервное копирование](#12-резервное-копирование)
13. [Восстановление из бэкапа](#13-восстановление-из-бэкапа)
14. [CI/CD: автоматический деплой через GitHub](#14-cicd-автоматический-деплой-через-github)
15. [Обновление приложения](#15-обновление-приложения)
16. [Откат к предыдущей версии](#16-откат-к-предыдущей-версии)

**Справочник:**

17. [Полезные команды (шпаргалка)](#17-полезные-команды-шпаргалка)
18. [Устранение неполадок](#18-устранение-неполадок)
19. [Чеклист продакшена](#19-чеклист-продакшена)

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
- [Timeweb Cloud](https://timeweb.cloud) — Россия/Казахстан
- [PS.kz](https://ps.kz) — Казахстан, локальные серверы

### Домен

Вам нужен домен (например `example.com`) с доступом к DNS-настройкам.

### Что должно быть на вашем компьютере

- SSH-клиент (на macOS/Linux уже есть, на Windows — PuTTY или Windows Terminal)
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
   │  :3000   │  │  :4000   │
   └──────────┘  └──┬──┬──┬─┘
                    │  │  │
          ┌─────────┘  │  └────────┐
          ▼            ▼           ▼
   ┌──────────┐ ┌──────────┐ ┌─────────┐
   │PostgreSQL│ │  Redis   │ │   S3    │
   │  (БД)    │ │  (кэш)   │ │ (файлы) │
   │  :5432   │ │  :6379   │ │ external│
   └──────────┘ └──────────┘ └─────────┘
```

**Что за что отвечает:**

- **Nginx** — принимает запросы из интернета и направляет к нужному сервису
- **Web (Next.js)** — то, что видит пользователь (сайт)
- **API (NestJS)** — серверная логика (авторизация, tRPC)
- **PostgreSQL** — база данных
- **Redis** — быстрый кэш и сессии
- **S3** — внешнее хранилище файлов (AWS S3, MinIO, и т.д.)

---

## 3. Подготовка сервера (автоматически)

### 3.1. Подключение к серверу

Откройте терминал и подключитесь:

```bash
ssh root@YOUR_SERVER_IP
```

> Замените `YOUR_SERVER_IP` на реальный IP-адрес вашего сервера.

**Ожидаемый результат:** Вы увидите приглашение вида `root@server:~#`

### 3.2. Запуск скрипта автоматической настройки

> Скрипт `setup-server.sh` автоматически:
>
> - Обновит систему
> - Установит Docker и Docker Compose
> - Создаст пользователя `deploy`
> - Настроит UFW файрвол (порты 22, 80, 443)
> - Создаст swap-файл 2GB
> - Настроит sysctl для production
> - Установит fail2ban
> - Создаст директории `/opt/app` и `/opt/backups`

```bash
# Клонируем проект (временно для получения скрипта)
cd /tmp
git clone https://github.com/YOUR_USERNAME/claudeproj.git
cd claudeproj

# Запускаем скрипт настройки
sudo ./scripts/setup-server.sh
```

**Ожидаемый результат:**

```
[INFO] Starting Ubuntu 24 VPS setup...
[INFO] Updating system packages...
[INFO] Installing required packages...
[INFO] Installing Docker...
[INFO] Docker installed successfully
[INFO] Creating deploy user...
[INFO] UFW firewall configured
[INFO] Swap configured
[INFO] Server setup complete!
```

### 3.3. Установка пароля для пользователя deploy

```bash
passwd deploy
```

> Придумайте надёжный пароль.

### 3.4. Настройка SSH-ключа для deploy

```bash
mkdir -p /home/deploy/.ssh
cp ~/.ssh/authorized_keys /home/deploy/.ssh/
chown -R deploy:deploy /home/deploy/.ssh
chmod 700 /home/deploy/.ssh
chmod 600 /home/deploy/.ssh/authorized_keys
```

### 3.5. Переключение на пользователя deploy

```bash
su - deploy
```

**Ожидаемый результат:** Приглашение изменится на `deploy@server:~$`

---

## 4. Клонирование проекта

```bash
cd /opt/app
git clone https://github.com/YOUR_USERNAME/claudeproj.git .
```

> Если директория не пуста, сначала очистите её.

**Проверка:**

```bash
ls -la
```

**Ожидаемый результат:** Список файлов проекта:

```
apps/
nginx/
scripts/
package.json
docker-compose.prod.yml
docker-compose.yml
...
```

---

## 5. Генерация паролей и секретов

> Каждый пароль и секрет должен быть уникальным и длинным.
> **Никогда** не используйте пароли из примеров!

Запустите эти команды — они сгенерируют случайные безопасные значения:

```bash
echo "=== СОХРАНИТЕ ЭТИ ЗНАЧЕНИЯ В НАДЁЖНОЕ МЕСТО ==="
echo ""
echo "POSTGRES_PASSWORD=$(openssl rand -base64 24 | tr -d '=/+')"
echo "REDIS_PASSWORD=$(openssl rand -base64 24 | tr -d '=/+')"
echo "SESSION_SECRET=$(openssl rand -hex 32)"
echo "LUCIA_SECRET=$(openssl rand -hex 32)"
echo ""
echo "=== КОНЕЦ СЕКРЕТОВ ==="
```

**Ожидаемый результат** (значения будут другими):

```
=== СОХРАНИТЕ ЭТИ ЗНАЧЕНИЯ В НАДЁЖНОЕ МЕСТО ===

POSTGRES_PASSWORD=xYz123AbC456...
REDIS_PASSWORD=qWe789RtY012...
SESSION_SECRET=a1b2c3d4e5f6...
LUCIA_SECRET=f6e5d4c3b2a1...

=== КОНЕЦ СЕКРЕТОВ ===
```

> **ВАЖНО:** Скопируйте все значения в блокнот или менеджер паролей.

---

## 6. Создание файла .env

### 6.1. Скопируйте шаблон

```bash
cp .env.production.example .env.production
```

### 6.2. Откройте файл для редактирования

```bash
nano .env.production
```

### 6.3. Заполните значения

Замените все заглушки на значения из шага 5:

```env
# ============================================================
# Production Environment Variables
# ============================================================

# App
NODE_ENV=production
PORT=4000
DOMAIN=your-domain.com
FRONTEND_URL=https://your-domain.com
BACKEND_URL=https://your-domain.com

# Database
DATABASE_URL="postgresql://postgres:ВСТАВЬТЕ_POSTGRES_PASSWORD@postgres:5432/production_db?schema=public"
DATABASE_POOL_SIZE=10
POSTGRES_USER=postgres
POSTGRES_PASSWORD=ВСТАВЬТЕ_POSTGRES_PASSWORD
POSTGRES_DB=production_db

# Redis
REDIS_URL="redis://redis:6379"
REDIS_PASSWORD=ВСТАВЬТЕ_REDIS_PASSWORD

# Authentication
SESSION_SECRET=ВСТАВЬТЕ_SESSION_SECRET
LUCIA_SECRET=ВСТАВЬТЕ_LUCIA_SECRET

# Rate Limiting
THROTTLE_TTL=60
THROTTLE_LIMIT=100

# S3 Storage (заполните своими значениями)
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_S3_BUCKET=your-bucket-name
AWS_S3_ENDPOINT=https://s3.amazonaws.com

# CORS
CORS_ORIGIN=https://your-domain.com,https://www.your-domain.com

# Logging
LOG_LEVEL=info
LOG_FORMAT=json
```

Сохраните файл: `Ctrl+O`, `Enter`, `Ctrl+X`.

### 6.4. Проверка

```bash
cat .env.production | grep -v '^#' | grep -v '^$' | head -10
```

**Ожидаемый результат:** Первые 10 непустых строк из вашего .env.

---

## 7. Настройка DNS (домены)

> DNS — это система, которая связывает доменное имя с IP-адресом вашего сервера.

### 7.1. Какие записи нужно создать

Зайдите в панель управления доменом и создайте **A-записи**:

| Тип | Имя                 | Значение         | TTL  |
| --- | ------------------- | ---------------- | ---- |
| A   | `@` (или ваш домен) | `YOUR_SERVER_IP` | 3600 |
| A   | `www`               | `YOUR_SERVER_IP` | 3600 |

### 7.2. Проверка DNS (ждём 5-30 минут)

```bash
dig +short your-domain.com
dig +short www.your-domain.com
```

**Ожидаемый результат:** IP-адрес вашего сервера:

```
185.100.50.25
185.100.50.25
```

> Если результат пустой — DNS ещё не обновился. Подождите 10-30 минут.

---

## 8. SSL-сертификаты (HTTPS)

> SSL-сертификат шифрует соединение между пользователем и сервером.
> Let's Encrypt выдаёт бесплатные сертификаты.

### 8.1. Получение сертификатов

> **ВАЖНО:** DNS из шага 7 уже должен работать!

```bash
sudo ./scripts/ssl-setup.sh --email admin@your-domain.com
```

**Ожидаемый результат:**

```
[INFO] Setting up SSL for domain: your-domain.com
[INFO] Installing certbot...
[INFO] Obtaining SSL certificate...
[INFO] SSL certificate obtained successfully
[INFO] Nginx configuration updated
[INFO] Auto-renewal cron job installed (runs daily at 3 AM)
```

### 8.2. Для тестирования (staging режим)

Если хотите сначала протестировать без реальных сертификатов:

```bash
sudo ./scripts/ssl-setup.sh --staging --email admin@your-domain.com
```

> Staging сертификаты не будут доверенными в браузере, но позволяют проверить процесс.

---

## 9. Сборка и запуск Docker-контейнеров

### 9.1. Запуск инфраструктуры (БД, Redis)

```bash
cd /opt/app
docker compose -f docker-compose.prod.yml up -d postgres redis
```

**Ожидаемый результат:**

```
[+] Running 2/2
 ✔ Container claudeproj-postgres  Started
 ✔ Container claudeproj-redis     Started
```

### 9.2. Подождите 15 секунд

```bash
sleep 15
```

### 9.3. Проверка что сервисы работают

```bash
docker compose -f docker-compose.prod.yml ps
```

**Ожидаемый результат:** Оба сервиса в статусе `Up (healthy)`.

### 9.4. Сборка и запуск приложения

```bash
./scripts/deploy.sh --build
```

> Сборка занимает 5-15 минут (зависит от мощности сервера).

**Ожидаемый результат:**

```
[INFO] Starting deployment (mode: build, branch: main)
[STEP] Pulling latest code...
[STEP] Generating nginx configuration...
[STEP] Docker images: build
[INFO] Building Docker images...
[STEP] Running database migrations...
[STEP] Starting services...
[STEP] Verifying service health...
[INFO] All services are healthy!
[INFO] Deployment completed successfully!
```

---

## 10. Инициализация базы данных

### 10.1. Применение миграций

> Миграции применяются автоматически при деплое. Но если нужно вручную:

```bash
docker compose -f docker-compose.prod.yml run --rm -T backend npx prisma migrate deploy
```

**Ожидаемый результат:**

```
Applying migration `20240101000000_init`
The following migration(s) have been applied:
...
Your database is now in sync with your Prisma schema.
```

---

## 11. Проверка: всё ли работает

### 11.1. Проверка здоровья сервисов

```bash
./scripts/health-check.sh
```

**Ожидаемый результат:**

```
Health Check - 2024-02-24 12:00:00
==========================================
Checking PostgreSQL... OK
Checking Redis... OK
Checking Backend API... OK
Checking Frontend... OK
Checking Nginx... OK
Checking external access... OK

==========================================
Summary:
==========================================
Service         Status
-------         ------
PostgreSQL      ✅ OK
Redis           ✅ OK
Backend         ✅ OK (200)
Frontend        ✅ OK (200)
Nginx           ✅ OK
External        ✅ OK (200)

All services healthy!
```

### 11.2. Проверка через браузер

Откройте в браузере:

- `https://your-domain.com` — главная страница
- `https://your-domain.com/api/v1/health` — health check API

---

## 12. Резервное копирование

### 12.1. Ручной бэкап

```bash
./scripts/backup.sh
```

**Ожидаемый результат:**

```
[INFO] Starting backup: backup_production_db_20240224_120000.sql.gz
[INFO] Using PostgreSQL container: claudeproj-postgres
[INFO] Creating database dump...
[INFO] Backup created: /opt/backups/daily/backup_production_db_20240224_120000.sql.gz (1.2M)
[INFO] Rotating daily backups (keeping last 7)...
[INFO] Backup completed successfully!
```

### 12.2. Автоматический бэкап (cron)

```bash
crontab -e
```

Добавьте в конец:

```
0 3 * * * /opt/app/scripts/backup.sh >> /opt/backups/backup.log 2>&1
```

> Бэкап будет создаваться каждый день в 3:00 ночи.

---

## 13. Восстановление из бэкапа

### 13.1. Просмотр доступных бэкапов

```bash
./scripts/restore.sh
```

**Ожидаемый результат:**

```
Available backups:

Daily backups:
-rw-r--r-- 1 deploy deploy 1.2M Feb 24 03:00 /opt/backups/daily/backup_production_db_20240224_030000.sql.gz
...

Weekly backups:
-rw-r--r-- 1 deploy deploy 1.2M Feb 18 03:00 /opt/backups/weekly/backup_production_db_weekly_20240218.sql.gz
...
```

### 13.2. Восстановление

```bash
./scripts/restore.sh /opt/backups/daily/backup_production_db_20240224_030000.sql.gz
```

> Скрипт попросит подтверждение перед восстановлением.

---

## 14. CI/CD: автоматический деплой через GitHub

### 14.1. Подготовка SSH-ключа для GitHub Actions

На сервере:

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f /home/deploy/.ssh/github_actions -N ""
cat /home/deploy/.ssh/github_actions.pub >> /home/deploy/.ssh/authorized_keys
cat /home/deploy/.ssh/github_actions
```

> Скопируйте содержимое приватного ключа.

### 14.2. Настройка секретов в GitHub

1. Откройте репозиторий на GitHub
2. Перейдите: **Settings** → **Secrets and variables** → **Actions**
3. Добавьте секреты:

| Имя секрета      | Значение                           |
| ---------------- | ---------------------------------- |
| `SERVER_HOST`    | IP-адрес сервера                   |
| `SERVER_USER`    | `deploy`                           |
| `SERVER_SSH_KEY` | Приватный ключ из предыдущего шага |
| `DOMAIN`         | Ваш домен (например: example.com)  |

### 14.3. Workflow уже настроен

При пуше в `main` автоматически:

1. Собираются Docker-образы
2. Пушатся в GHCR
3. Деплоятся на сервер через SSH
4. Проверяется health check

---

## 15. Обновление приложения

### 15.1. Быстрое обновление (pull из реестра)

```bash
./scripts/deploy.sh --pull
```

### 15.2. Полное обновление (сборка на сервере)

```bash
./scripts/deploy.sh --build
```

### 15.3. Обновление без миграций

```bash
./scripts/deploy.sh --build --skip-migrate
```

### 15.4. Через Makefile

```bash
make deploy        # сборка на сервере
make deploy-pull   # pull из реестра
```

---

## 16. Откат к предыдущей версии

```bash
cd /opt/app

# 1. Посмотреть историю
git log --oneline -10

# 2. Вернуться к нужному коммиту
git checkout HASH

# 3. Пересобрать и перезапустить
./scripts/deploy.sh --build

# 4. Проверить
./scripts/health-check.sh
```

---

## 17. Полезные команды (шпаргалка)

### Makefile команды

```bash
make help           # показать все команды
make dev            # запуск development окружения
make up             # запуск production окружения
make down           # остановить production
make logs           # логи production
make ps             # статус контейнеров
make deploy         # деплой со сборкой
make deploy-pull    # деплой с pull из реестра
make backup         # создать бэкап
make restore        # восстановить из бэкапа
make health-check   # проверить здоровье сервисов
make migrate        # применить миграции
make clean          # очистить неиспользуемые Docker ресурсы
```

### Docker команды

```bash
# Статус контейнеров
docker compose -f docker-compose.prod.yml ps

# Логи конкретного сервиса
docker compose -f docker-compose.prod.yml logs -f backend
docker compose -f docker-compose.prod.yml logs -f frontend

# Перезапуск сервиса
docker compose -f docker-compose.prod.yml restart backend

# Вход в контейнер
docker compose -f docker-compose.prod.yml exec backend sh

# Очистка Docker
docker system prune -f
docker image prune -f
```

### Nginx команды

```bash
# Проверка конфигурации
docker compose -f docker-compose.prod.yml exec nginx nginx -t

# Перезагрузка конфигурации
docker compose -f docker-compose.prod.yml exec nginx nginx -s reload
```

---

## 18. Устранение неполадок

### Сайт не открывается (502 Bad Gateway)

**Причина:** Nginx работает, но приложение не запущено.

```bash
# Проверить контейнеры
docker compose -f docker-compose.prod.yml ps

# Проверить логи
docker compose -f docker-compose.prod.yml logs backend
docker compose -f docker-compose.prod.yml logs frontend

# Перезапустить
docker compose -f docker-compose.prod.yml restart backend frontend
```

### Сайт не открывается (connection refused)

**Причина:** Nginx не работает или порт закрыт.

```bash
# Проверить Nginx
docker compose -f docker-compose.prod.yml ps nginx

# Проверить файрвол
sudo ufw status

# Перезапустить Nginx
docker compose -f docker-compose.prod.yml restart nginx
```

### БД недоступна

```bash
# Проверить PostgreSQL
docker compose -f docker-compose.prod.yml exec postgres pg_isready -U postgres

# Перезапустить
docker compose -f docker-compose.prod.yml restart postgres

# Подождать и перезапустить backend
sleep 10
docker compose -f docker-compose.prod.yml restart backend
```

### Нехватка памяти при сборке

```bash
# Проверить память
free -h

# Добавить swap (если нет)
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

### Нехватка дискового пространства

```bash
# Проверить диск
df -h

# Очистить Docker
docker system prune -a -f

# Очистить старые бэкапы
find /opt/backups -mtime +30 -delete
```

### Контейнер постоянно перезапускается

```bash
# Посмотреть причину
docker compose -f docker-compose.prod.yml logs --tail 100 backend

# Типичные причины:
# - Неправильные переменные в .env
# - БД недоступна
# - Порт занят
```

---

## 19. Чеклист продакшена

Перед запуском в продакшен проверьте:

### Безопасность

- [ ] Изменены все пароли и секреты (не используются значения из примеров)
- [ ] UFW файрвол включен (порты 22, 80, 443)
- [ ] fail2ban настроен
- [ ] SSH вход только по ключу (PasswordAuthentication no)
- [ ] Root вход запрещён (PermitRootLogin no)

### SSL

- [ ] SSL сертификат установлен
- [ ] Автопродление настроено (cron)

### Резервное копирование

- [ ] Бэкап работает (проверен вручную)
- [ ] Автоматический бэкап настроен (cron)
- [ ] Восстановление проверено

### Мониторинг

- [ ] Health check работает (`./scripts/health-check.sh`)
- [ ] Логи доступны (`make logs`)

### CI/CD

- [ ] GitHub secrets настроены
- [ ] Автодеплой работает

---

## Файлы проекта

| Файл                        | Описание                     |
| --------------------------- | ---------------------------- |
| `docker-compose.prod.yml`   | Production Docker Compose    |
| `docker-compose.yml`        | Development Docker Compose   |
| `.env.production.example`   | Шаблон переменных окружения  |
| `nginx/nginx.conf`          | Конфигурация Nginx (HTTP)    |
| `nginx/nginx.conf.template` | Шаблон Nginx (HTTPS с SSL)   |
| `scripts/setup-server.sh`   | Настройка сервера (один раз) |
| `scripts/deploy.sh`         | Деплой приложения            |
| `scripts/ssl-setup.sh`      | Настройка SSL сертификатов   |
| `scripts/backup.sh`         | Резервное копирование БД     |
| `scripts/restore.sh`        | Восстановление из бэкапа     |
| `scripts/health-check.sh`   | Проверка здоровья сервисов   |
| `Makefile`                  | Удобные команды              |
| `.github/workflows/cd.yml`  | CI/CD pipeline               |
| `.dockerignore`             | Исключения для Docker build  |
