# Workflow Guide

**Project:** Treasury Holding System
**Methodology:** Elite Dev System v2.0

---

## 🔄 Development Workflow

### Phase 0: Pre-Analysis ✅ CURRENT
1. ✅ Research & Planning
2. ✅ Feature Library search
3. ✅ External hub search
4. ✅ Create mandatory docs (README, .ai-rules, CHANGELOG, task.md)
5. ✅ Create implementation plan

### Phase 1: Database Design
1. Design schema (9 tables)
2. Create migration files
3. Apply migrations locally
4. Test with seed data
5. Update docs

### Phase 2: Backend Development
1. Setup Express + PostgreSQL connection
2. Create authentication (reuse from Feature Library)
3. Build modules (6 core modules)
4. Write unit tests
5. Update API docs

### Phase 3: Frontend Development
1. Setup Next.js 14
2. Create layout + navigation
3. Build 6 dashboards
4. Connect to backend APIs
5. Add form validations

### Phase 4: Testing & Deployment
1. Integration tests
2. E2E tests
3. Docker configuration
4. Deploy to staging
5. Production deployment

---

## 🎯 Feature Development Workflow

### Step 1: Plan (BEFORE code)
```markdown
## Feature: [Name]

**Purpose:** [What it does]
**Affected:** [Modules, files, tables]
**Dependencies:** [Other features needed]
**Estimated Time:** [hours]
```

### Step 2: Search (Feature Library + External)
- Check `feature-library/` for similar
- Search npm for libraries
- Document findings in implementation_plan.md

### Step 3: Design
- Update `task.md` with sub-tasks
- Create migration (if DB changes)
- Design API endpoints
- Design UI wireframe

### Step 4: Implement
- Backend first
- Then frontend
- Test as you go

### Step 5: Document
- Update `task.md` (mark complete)
- Update `CHANGELOG.md`
- Update `.ai-rules.md` (if new pattern)
- Consider extraction to Feature Library

---

## 📝 Git Workflow

### Branches
```
main - Production
develop - Integration
feature/feature-name - New features
hotfix/issue-name - Emergency fixes
```

### Commits
```bash
# Format
git commit -m "type(scope): description"

# Types
feat: New feature
fix: Bug fix
docs: Documentation
refactor: Code refactor
test: Tests
chore: Maintenance

# Examples
git commit -m "feat(hierarchy): add company tree visualization"
git commit -m "fix(auth): resolve JWT expiration issue"
git commit -m "docs(readme): update installation steps"
```

### Pull Request
1. Create feature branch
2. Implement + test
3. Update docs
4. Create PR
5. Review + merge

---

## 🧪 Testing Workflow

### Backend Tests
```bash
# Run all tests
npm test

# Run specific module
npm test -- hierarchy

# Coverage
npm run test:coverage
```

### Frontend Tests
```bash
# Component tests
npm test

# E2E (Cypress/Playwright)
npm run e2e
```

---

## 🚀 Deployment Workflow

### 1. Pre-Deploy
- Run `docs/DEPLOYMENT_CHECKLIST.md`
- All checks pass ✅

### 2. Deploy
```bash
# Staging first
git push origin develop

# Then production (after testing)
git checkout main
git merge develop
git push origin main
```

### 3. Monitor
- Check logs for 30 min
- Verify critical paths
- Update status

---

## 📚 Documentation Workflow

### When to Update Docs

| Document | Trigger |
|----------|---------|
| `task.md` | Every feature progress |
| `CHANGELOG.md` | Every release/deploy |
| `README.md` | Setup changes, new features |
| `.ai-rules.md` | New pattern, lesson learned |
| `API_DOCS.md` | New/changed endpoints |
| Feature Library | Successful reusable feature |

---

## 🔍 Code Review Checklist

- [ ] Code follows project conventions
- [ ] No hardcoded values (use .env)
- [ ] Error handling implemented
- [ ] Input validation present
- [ ] Tests added/updated
- [ ] Docs updated
- [ ] No console.logs
- [ ] SQL injection safe (parameterized)

---

## 📊 Weekly Routine

### Monday
- Review `task.md`
- Plan week priorities
- Check open issues

### Friday
- Update `CHANGELOG.md` (if deployed)
- Update Feature Library (if new feature complete)
- Backup database
- Review metrics

---

**Maintained by:** Jorge
**Last Updated:** 2024-12-03
