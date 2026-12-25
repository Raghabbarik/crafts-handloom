#!/usr/bin/env bash
set -euo pipefail

# Automated Docker Backup Script for TruKala (Hostinger VPS)
# Add to crontab: 0 2 * * * /opt/kalasetu/scripts/backup-docker.sh >> /var/log/trukala-backup.log 2>&1

BACKUP_DIR="/opt/kalasetu-backups/$(date +%F_%H-%M)"
mkdir -p "$BACKUP_DIR"

echo "[$(date -Iseconds)] Starting TruKala backup to $BACKUP_DIR..."

# 1. PostgreSQL dump
docker exec kalasetu-postgres pg_dump -U kalasetu kalasetu | gzip > "$BACKUP_DIR/postgres.sql.gz"

# 2. Redis RDB snapshot
docker exec kalasetu-redis redis-cli SAVE
docker cp kalasetu-redis:/data/dump.rdb "$BACKUP_DIR/redis-dump.rdb"

# 3. Prune backups older than 14 days
find /opt/kalasetu-backups -maxdepth 1 -type d -mtime +14 -exec rm -rf {} +

echo "[$(date -Iseconds)] Backup completed successfully."
