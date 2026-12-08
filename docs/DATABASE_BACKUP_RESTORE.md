# New Life Pharmacy — Database & Storage Backup / Restore Runbook

Because New Life Pharmacy handles **live multi-tenant financial ledgers, inventory batches, cash shifts, supplier payables, and prescription records**, both **MongoDB** and **Private File Storage (`UPLOAD_DIR`)** must be backed up on a verified schedule.

> See also backend reference: [`BN-new-life-pharmacy/docs/BACKUP_AND_RECOVERY.md`](../../BN-new-life-pharmacy/docs/BACKUP_AND_RECOVERY.md).

---

## 1. Backup Scope & Frequency

| Asset | Production Mechanism | Frequency | Retention | Encryption |
|---|---|---|---|---|
| **MongoDB Database** | MongoDB Atlas Continuous Cloud Backup (preferred) **OR** automated `mongodump --archive --gzip` to off-server encrypted object storage | Daily automated snapshot (+ point-in-time recovery on Atlas M10+) | 14 daily + 4 weekly + 3 monthly | Encrypted at rest (Atlas KMS / GPG/AES-256) |
| **Private File Storage** (`/var/lib/newlife-pharmacy/storage`) | `rsync` / `rclone` / encrypted `tar.gz` off-VPS | Daily (off-peak, e.g. 03:00 Africa/Cairo) | 14 days (respecting 30-day prescription purge policy!) | Encrypted in transit & at rest |
| **Environment & Nginx Configs** | Encrypted password manager / secrets vault | On every config change | Versioned | Never store plaintext in Git or unencrypted backups |

> **Privacy Compliance Note:** Prescriptions and sensitive OCR images are automatically purged after `PRESCRIPTION_IMAGE_RETENTION_DAYS` (default **30 days**). Ensure off-server file backup retention does **not** retain deleted prescription images indefinitely beyond your stated privacy retention window.

---

## 2. Manual & Automated MongoDB Backups (`mongodump`)

Install MongoDB Database Tools on the VPS (or dedicated backup host):
```bash
# Verify mongodump / mongorestore are installed
mongodump --version
mongorestore --version
```

### 2.1 Logical Backup Script (`/usr/local/bin/newlife-db-backup.sh`)
```bash
#!/usr/bin/env bash
set -euo pipefail

source /var/www/newlife-pharmacy/backend/.env.production
BACKUP_DIR="/var/backups/newlife-pharmacy/mongo"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/newlife_${TIMESTAMP}.archive.gz"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

mongodump --uri="${DB_URI}" --archive="${OUT_FILE}" --gzip
chmod 600 "${OUT_FILE}"

# Verify archive integrity immediately
gzip -t "${OUT_FILE}"

# Prune local backups older than 14 days (after off-site sync)
find "${BACKUP_DIR}" -type f -name "newlife_*.archive.gz" -mtime +14 -delete
echo "[OK] MongoDB backup written: ${OUT_FILE}"
```

Schedule via cron (`sudo crontab -e`):
```cron
0 1 * * * /usr/local/bin/newlife-db-backup.sh >> /var/log/newlife-pharmacy/backup.log 2>&1
```
*(01:00 UTC = 03:00 Africa/Cairo)*

---

## 3. Private File Storage Backup

```bash
# Sync persistent storage directory preserving permissions (exclude temp files)
tar -czf "/var/backups/newlife-pharmacy/storage_$(date -u +%Y%m%d).tar.gz" \
  -C /var/lib/newlife-pharmacy storage
chmod 600 /var/backups/newlife-pharmacy/storage_*.tar.gz
```
Sync both `/var/backups/newlife-pharmacy/` archives to an off-VPS location (e.g. Backblaze B2, AWS S3, Cloudflare R2, or Hostinger remote backup) using `rclone` with server-side or client-side encryption.

---

## 4. Non-Production Restore Verification (Mandatory Monthly Drill)

A backup that has never been restored is **not** a backup. Verify restores at least **once per month** and **before any major database migration** using an isolated staging database (`newlife_pharmacy_restore_test`):

```bash
# NEVER run --drop against production without an active maintenance window and fresh pre-restore snapshot!
mongorestore \
  --uri="mongodb+srv://<staging_user>:<staging_pass>@<staging_cluster>/newlife_pharmacy_restore_test" \
  --nsFrom="newlife_pharmacy.*" \
  --nsTo="newlife_pharmacy_restore_test.*" \
  --archive="/var/backups/newlife-pharmacy/mongo/newlife_<TIMESTAMP>.archive.gz" \
  --gzip \
  --drop
```

### Post-Restore Verification Checklist
1. Check critical collection document counts (`users`, `pharmacies`, `medicines`, `pharmacy_stocks`, `stock_batches`, `sales_invoices`, `purchase_invoices`, `supplier_ledger`, `cash_transactions`, `subscriptions`).
2. Confirm immutable ledger collections (`supplier_ledger`, `stock_movements`, `cash_transactions`, `customer_ledger`) restored cleanly with indexes intact.
3. Point a staging API instance to the restored DB and verify `GET /health/ready` returns `200`, Super Admin login works, and an Owner dashboard + sales report loads cleanly.

---

## 5. Pre-Migration Backup Precautions

Before running **any** migration script (`npm run migrate:*`) in production:
1. Enable a brief maintenance notice or pause writes if running bulk backfills.
2. Trigger an on-demand MongoDB Atlas snapshot **and** run `/usr/local/bin/newlife-db-backup.sh`.
3. Test the migration script on a restored copy of production data in staging first.
4. Confirm zero errors in application logs after running the migration.

---

## 6. Emergency Production Restore Procedure

1. Stop application writes immediately to prevent split-brain mutations:
   ```bash
   pm2 stop newlife-api
   ```
2. Capture a forensic dump of the current (damaged) database before overwriting it.
3. Restore the last known-good Atlas snapshot (or `mongorestore --archive=... --gzip --drop` from verified archive).
4. If file storage was also corrupted, restore `/var/lib/newlife-pharmacy/storage` and re-apply ownership:
   ```bash
   sudo chown -R deploy:deploy /var/lib/newlife-pharmacy/storage
   sudo chmod 750 /var/lib/newlife-pharmacy/storage
   ```
5. Start `pm2 start newlife-api`, verify `GET /health/ready`, and audit the latest `sales_invoices`, `daily_closings`, and `supplier_ledger` entries.
