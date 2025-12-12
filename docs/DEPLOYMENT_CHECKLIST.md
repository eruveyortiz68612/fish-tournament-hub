# Pre-Deployment Checklist

**Project:** Treasury Holding System
**Last Updated:** 2024-12-03

---

## 📋 Before EVERY Deployment

### ✅ Code Quality
- [ ] All tests pass locally (`npm test`)
- [ ] No ESLint errors (`npm run lint`)
- [ ] No TypeScript errors (`npm run type-check`)
- [ ] Code reviewed (if team)
- [ ] No `console.log` in production code
- [ ] No commented code blocks
- [ ] No hardcoded credentials

### ✅ Database
- [ ] Migrations applied in order
- [ ] Seed data verified (if needed)
- [ ] Backup created BEFORE migration
- [ ] Rollback plan tested
- [ ] Indexes exist on critical columns

### ✅ Environment
- [ ] `.env` variables configured correctly
- [ ] `NODE_ENV=production`
- [ ] All secrets rotated (JWT_SECRET, DB passwords)
- [ ] CORS whitelist updated
- [ ] File upload limits configured

### ✅ Documentation
- [ ] `task.md` updated (feature marked complete)
- [ ] `CHANGELOG.md` updated (version + changes)
- [ ] `README.md` updated (if setup changed)
- [ ] `.ai-rules.md` updated (if new pattern/lesson)
- [ ] API docs updated (if endpoints changed)

### ✅ Feature Library
- [ ] Successful feature evaluated for extraction
- [ ] If reusable → extracted to `feature-library/`
- [ ] README created for extracted feature

### ✅ Security
- [ ] Dependencies updated (`npm audit fix`)
- [ ] No high/critical vulnerabilities
- [ ] SQL injection tested (parameterized queries)
- [ ] XSS prevention verified
- [ ] Authentication tested
- [ ] Authorization roles verified

### ✅ Performance
- [ ] No N+1 queries (check logs)
- [ ] Large datasets tested
- [ ] Response times acceptable (<500ms API)
- [ ] Memory leaks checked

### ✅ Monitoring
- [ ] Error logging configured
- [ ] Health check endpoint working (`/health`)
- [ ] Alerts configured (if production)

---

## 🚀 Deployment Steps

### 1. Pre-Deploy
```bash
# Pull latest
git pull origin main

# Install dependencies
npm install

# Run tests
npm test

# Build
npm run build
```

### 2. Database Migration
```bash
# Backup first!
pg_dump treasury_holding > backup_$(date +%Y%m%d).sql

# Apply migrations
npm run migrate
```

### 3. Deploy
```bash
# Stop services
docker-compose down

# Pull new images / rebuild
docker-compose build

# Start services
docker-compose up -d

# Verify
docker-compose ps
docker-compose logs -f
```

### 4. Post-Deploy Verification
- [ ] Health check returns 200
- [ ] Login works
- [ ] Critical paths tested:
  - [ ] Create company
  - [ ] Generate invoice
  - [ ] Execute cascade
  - [ ] Upload bank statement

### 5. Rollback Plan (if issues)
```bash
# Restore database
psql treasury_holding < backup_$(date +%Y%m%d).sql

# Revert code
git revert <commit-hash>

# Redeploy previous version
docker-compose up -d
```

---

## 📊 Post-Deployment

- [ ] Monitor logs for 30 minutes
- [ ] Check error rates
- [ ] Verify user functionality
- [ ] Update deployment log
- [ ] Notify team (if applicable)

---

**Maintained by:** Jorge
**Emergency Contact:** [Your contact info]
