# Pre-Deploy Checklist

Используй этот чек-лист перед каждым деплоем в production.

## Code Quality

- [ ] Все тесты проходят (`pnpm test`)
- [ ] Test coverage >= 70%
- [ ] Нет TypeScript ошибок (`pnpm type-check`)
- [ ] Нет Biome warnings (`pnpm lint`)
- [ ] Build проходит успешно (`pnpm build`)
- [ ] Bundle size не увеличился значительно
- [ ] Нет console.log/debugger в production коде
- [ ] Source maps отключены для production

## Security

- [ ] Security audit пройден (`pnpm audit`)
- [ ] Нет критичных уязвимостей в зависимостях
- [ ] Environment variables правильно настроены
- [ ] Секреты не в коде (проверено git history)
- [ ] CORS правильно настроен
- [ ] Rate limiting включен
- [ ] HTTPS enforced
- [ ] Security headers настроены
- [ ] CSP (Content Security Policy) настроен

## Database

- [ ] Миграции протестированы на staging
- [ ] Rollback миграций работает
- [ ] Backup создан перед миграцией
- [ ] Индексы добавлены для новых queries
- [ ] Seed данные актуальны (для staging)
- [ ] Database connection pooling настроен

## API

- [ ] Все endpoints задокументированы
- [ ] Breaking changes документированы
- [ ] API версионирование учтено
- [ ] Rate limits настроены
- [ ] CORS whitelist актуален
- [ ] Error responses стандартизированы
- [ ] Pagination работает корректно

## Frontend

- [ ] Production build протестирован локально
- [ ] Lighthouse score > 90
- [ ] Core Web Vitals в норме:
  - LCP < 2.5s
  - FID < 100ms
  - CLS < 0.1
- [ ] Images оптимизированы
- [ ] Lazy loading работает
- [ ] Service worker корректен (если есть)
- [ ] Meta tags для SEO настроены

## Testing

- [ ] Smoke tests на staging пройдены
- [ ] Critical user flows протестированы вручную
- [ ] E2E тесты на staging проходят
- [ ] Performance тесты показывают OK
- [ ] Load testing проведен (если major release)
- [ ] Cross-browser testing (Chrome, Firefox, Safari)
- [ ] Mobile testing (iOS, Android)

## Monitoring & Logging

- [ ] Error tracking настроен (Sentry)
- [ ] Logging уровень правильный (не DEBUG в prod)
- [ ] Monitoring dashboards актуальны
- [ ] Alerts настроены
- [ ] Health check endpoint работает

## Documentation

- [ ] README актуален
- [ ] CHANGELOG обновлен
- [ ] API documentation обновлена
- [ ] Migration guide создан (если breaking changes)
- [ ] Release notes подготовлены

## Environment

- [ ] Production environment variables актуальны
- [ ] ENV файл синхронизирован с platform
- [ ] Database URL правильный
- [ ] API keys актуальны
- [ ] Third-party services credentials проверены

## Infrastructure

- [ ] CDN cache invalidation настроен
- [ ] DNS records актуальны
- [ ] SSL certificate валиден
- [ ] Load balancer настроен
- [ ] Auto-scaling настроен (если нужно)

## Rollback Plan

- [ ] Previous version tagged в git
- [ ] Rollback процедура документирована
- [ ] Database rollback миграции готовы
- [ ] Команда знает как откатить
- [ ] Время на rollback оценено

## Team Communication

- [ ] Команда уведомлена о деплое
- [ ] Maintenance window согласован (если нужен)
- [ ] Stakeholders уведомлены о новых фичах
- [ ] Support team проинформирован о изменениях
- [ ] On-call engineer назначен

## Post-Deploy Monitoring

- [ ] План мониторинга после деплоя готов
- [ ] Метрики для отслеживания определены:
  - Error rate
  - Response time
  - CPU/Memory usage
  - User engagement
- [ ] Rollback trigger points определены

## Specific Checks

### For New Features

- [ ] Feature flag настроен (если используется)
- [ ] Analytics events добавлены
- [ ] A/B testing настроен (если нужен)
- [ ] User documentation готова
- [ ] Training materials подготовлены (если нужны)

### For Bug Fixes

- [ ] Bug воспроизведен и исправлен
- [ ] Regression tests добавлены
- [ ] Related issues проверены
- [ ] Users уведомлены (если баг затрагивал их)

### For Performance Optimizations

- [ ] Benchmarks показывают улучшение
- [ ] Метрики до/после задокументированы
- [ ] Нет performance regressions в других местах
- [ ] Cache invalidation работает правильно

### For Breaking Changes

- [ ] Deprecation warnings добавлены заранее
- [ ] Migration path документирован
- [ ] Users уведомлены заблаговременно
- [ ] Backwards compatibility period определен
- [ ] Old API version все еще работает (если нужно)

## Legal & Compliance

- [ ] Privacy policy обновлена (если нужно)
- [ ] Terms of service актуальны
- [ ] GDPR compliance соблюден
- [ ] Cookie consent работает
- [ ] Data retention policies соблюдены

## Final Checklist

- [ ] Staging environment точная копия production
- [ ] Deploy script протестирован
- [ ] Deploy time выбран (low traffic period)
- [ ] Все PR merged и approved
- [ ] Git tags созданы
- [ ] Release branch создан
- [ ] CI/CD pipeline зеленый

## During Deploy

- [ ] Monitor error rate в real-time
- [ ] Check health endpoints
- [ ] Watch server resources (CPU, memory)
- [ ] Monitor database connections
- [ ] Check application logs
- [ ] Verify critical user flows работают

## Post-Deploy (в течение 1 часа)

- [ ] Smoke tests пройдены
- [ ] Error rate нормальный (< 0.1%)
- [ ] Response time в пределах нормы
- [ ] No spike в server resources
- [ ] Database performance OK
- [ ] CDN работает правильно
- [ ] Critical features протестированы вручную
- [ ] User reports проверены

## Post-Deploy (в течение 24 часов)

- [ ] Performance metrics стабильны
- [ ] Error tracking clean
- [ ] User feedback собран
- [ ] Analytics показывают норму
- [ ] No unusual patterns в логах
- [ ] Deployment retrospective запланирован

## Rollback Triggers

Откатить деплой если:

- [ ] Error rate > 1%
- [ ] Response time > 2x обычного
- [ ] CPU/Memory > 90%
- [ ] Critical feature не работает
- [ ] Database performance деградация
- [ ] User reports о critical bugs

## Emergency Contacts

| Role | Name | Contact |
|------|------|---------|
| Tech Lead | - | - |
| DevOps | - | - |
| Database Admin | - | - |
| On-Call Engineer | - | - |

## Sign-off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Developer | - | - | - |
| Tech Lead | - | - | - |
| QA | - | - | - |
| DevOps | - | - | - |

---

## Notes

Добавь специфичные для проекта проверки здесь.

**Помни**: Лучше отложить деплой, чем деплоить с проблемами.
