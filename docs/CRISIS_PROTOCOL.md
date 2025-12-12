# Crisis Protocol

**Project:** Treasury Holding System
**Emergency Contact:** [Your contact]

---

## 🚨 WHEN TO USE THIS PROTOCOL

**Activate IMMEDIATELY if:**
- 🔴 System is DOWN (no response)
- 🔴 Data corruption detected
- 🔴 Security breach suspected
- 🔴 Critical feature BROKEN (can't process payments)
- 🔴 Database connection lost

---

## ⚡ IMMEDIATE ACTIONS (First 5 Minutes)

### 1. ASSESS SEVERITY

**P0 - Critical (production down)**
- Cannot log in
- Cannot process transfers
- Database unavailable
- **Action:** Follow P0 protocol below

**P1 - High (major feature broken)**
- Can login, but feature broken
- Some users affected
- **Action:** Follow P1 protocol below

**P2 - Medium (minor issue)**
- UI bug
- Cosmetic issue
- **Action:** Log issue, fix in next release

### 2. COMMUNICATION

**Notify stakeholders:**
```
PRIORITY: [P0/P1/P2]
ISSUE: [Brief description]
IMPACT: [Who/what is affected]
STATUS: Investigating
ETA: [Estimate or "Unknown"]
```

---

## 🔴 P0 PROTOCOL (CRITICAL)

### Step 1: Check Health
```bash
# Is backend responding?
curl http://your-domain.com/health

# If NO response → backend down
```

### Step 2: Check Database
```bash
# Can connect to DB?
docker exec -it treasury-db psql -U postgres -d treasury_holding

# If CONNECTION ERROR → DB down
```

### Step 3: Check Logs
```bash
# Backend logs
docker-compose logs --tail=100 backend

# Database logs
docker-compose logs --tail=100 postgres

# Look for: ERROR, FATAL, CRASH
```

### Step 4: ROLLBACK (if recent deploy)
```bash
# 1. Restore database
psql treasury_holding < backup_YYYYMMDD.sql

# 2. Revert code
git log --oneline
git revert <last-commit-hash>

# 3. Redeploy
docker-compose up -d
```

### Step 5: If Rollback Fails
```bash
# Nuclear option: restore from last known good state
docker-compose down
docker volume rm treasury_postgres_data
# Restore from backup
psql treasury_holding < last_known_good_backup.sql
docker-compose up -d
```

---

## 🟡 P1 PROTOCOL (HIGH)

### Step 1: Isolate Issue
- Can reproduce?
- Specific user/company/feature?
- Recent changes related?

### Step 2: Temporary Workaround
- Disable broken feature temporarily?
- Manual process possible?
- Redirect users?

### Step 3: Fix
- Create hotfix branch
- Fix + test locally
- Deploy hotfix

### Step 4: Monitor
- Verify fix works
- Monitor for 1 hour

---

## 🔐 SECURITY BREACH PROTOCOL

### If Unauthorized Access Suspected

**IMMEDIATE:**
1. Rotate ALL secrets (JWT_SECRET, DB passwords, API keys)
2. Invalidate all active sessions
3. Review access logs
4. Change admin passwords

**INVESTIGATION:**
```bash
# Check recent logins
psql treasury_holding -c "SELECT * FROM users ORDER BY last_login DESC LIMIT 50;"

# Check recent changes
git log --since="24 hours ago" --all

# Check database audit logs
SELECT * FROM pg_stat_activity;
```

---

## 💾 DATA CORRUPTION PROTOCOL

### If Data Looks Wrong

1. **STOP all writes immediately**
```bash
# Put system in read-only mode
# (disable POST/PUT/DELETE endpoints)
```

2. **Assess damage**
```sql
-- Check critical tables
SELECT COUNT(*) FROM companies;
SELECT COUNT(*) FROM intercompany_transfers;
SELECTCOUNT(*) FROM intercompany_invoices;

-- Look for anomalies
SELECT * FROM companies WHERE path IS NULL;
SELECT * FROM intercompany_transfers WHERE amount < 0;
```

3. **Restore from backup**
```bash
# Find last good backup
ls -lth backups/

# Restore
psql treasury_holding < backups/backup_YYYYMMDD.sql
```

---

## 📞 ESCALATION PATH

**Level 1:** Self-diagnosis (15 min)
**Level 2:** Review docs + logs (30 min)
**Level 3:** Rollback to last known good (1 hour)
**Level 4:** Contact database admin / DevOps
**Level 5:** Restore from backup + rebuild

---

## ✅ POST-CRISIS

### After Resolution

- [ ] Document what happened
- [ ] Root cause analysis
- [ ] Update `.ai-rules.md` with lesson learned
- [ ] Improve monitoring/alerts
- [ ] Add test to prevent recurrence
- [ ] Update this crisis protocol if needed

### Crisis Report Template
```markdown
## Crisis Report - [Date]

**Severity:** P0/P1/P2
**Duration:** [Start] - [End]
**Impact:** [Description]

**Root Cause:**
[What caused it]

**Resolution:**
[How it was fixed]

**Prevention:**
[How to prevent in future]

**Action Items:**
- [ ] Task 1
- [ ] Task 2
```

---

**Last Updated:** 2024-12-03
**Maintained by:** Jorge
