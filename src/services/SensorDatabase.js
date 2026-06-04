import * as SQLite from 'expo-sqlite';

const DB_NAME = 'sensor_logger.db';

// Reading statuses
export const ReadingStatus = {
  PENDING: 'pending',
  SENDING: 'sending',
  SENT: 'sent',
  FAILED: 'failed',
};

class SensorDatabase {
  db = null;
  isInitialized = false;
  initPromise = null;

  async init() {
    if (this.isInitialized) return;

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      try {
        this.db = await SQLite.openDatabaseAsync(DB_NAME);

        await this.db.execAsync(`
          PRAGMA journal_mode = WAL;
          PRAGMA busy_timeout = 30000;

          CREATE TABLE IF NOT EXISTS readings (
            id TEXT PRIMARY KEY,
            timestamp TEXT NOT NULL,
            status TEXT DEFAULT 'pending',
            retry_count INTEGER DEFAULT 0,
            last_attempt TEXT,
            batch_id TEXT,
            data TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
          );

          CREATE INDEX IF NOT EXISTS idx_readings_status ON readings(status);
          CREATE INDEX IF NOT EXISTS idx_readings_timestamp ON readings(timestamp);
        `);

        this.isInitialized = true;
        console.log('[SensorDB] Database initialized');
      } catch (error) {
        this.initPromise = null; // Allow retry on failure
        console.error('[SensorDB] Failed to initialize:', error);
        throw error;
      }
    })();

    return this.initPromise;
  }

  async insertReadings(readings) {
    await this.init();

    if (!readings || readings.length === 0) return [];

    const timestamp = new Date().toISOString();
    const ids = [];

    try {
      // Build a single INSERT statement with multiple values
      const values = [];
      const placeholders = [];

      for (const reading of readings) {
        const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        ids.push(id);
        const data = JSON.stringify(reading);
        values.push(id, timestamp, ReadingStatus.PENDING, data);
        placeholders.push('(?, ?, ?, ?)');
      }

      await this.db.runAsync(
        `INSERT INTO readings (id, timestamp, status, data) VALUES ${placeholders.join(', ')}`,
        values
      );

      return ids;
    } catch (error) {
      console.error('[SensorDB] Failed to insert readings:', error);
      throw error;
    }
  }

  async getPendingReadings(limit = 50) {
    await this.init();

    try {
      // Get pending, failed (for retry), and stuck sending readings
      // SENDING readings older than 10 seconds are considered stuck (request timed out or crashed)
      const readings = await this.db.getAllAsync(
        `SELECT id, timestamp, data, retry_count, status
         FROM readings
         WHERE status = ?
            OR (status = ? AND retry_count < 5)
            OR (status = ? AND last_attempt < datetime('now', '-10 seconds'))
         ORDER BY timestamp ASC
         LIMIT ?`,
        [ReadingStatus.PENDING, ReadingStatus.FAILED, ReadingStatus.SENDING, limit]
      );

      console.log('[SensorDB] Found', readings.length, 'pending readings');

      return readings.map(r => ({
        id: r.id,
        timestamp: r.timestamp,
        retryCount: r.retry_count,
        ...JSON.parse(r.data),
      }));
    } catch (error) {
      console.error('[SensorDB] Failed to get pending readings:', error);
      throw error;  // Don't swallow errors - let caller handle it
    }
  }

  async getAllReadings() {
    await this.init();

    try {
      // Everything still in the table is un-synced (sent readings are deleted),
      // so export the whole queue regardless of status.
      const readings = await this.db.getAllAsync(
        `SELECT id, timestamp, data, retry_count, status
         FROM readings
         ORDER BY timestamp ASC`
      );

      return readings.map(r => ({
        id: r.id,
        timestamp: r.timestamp,
        status: r.status,
        retryCount: r.retry_count,
        ...JSON.parse(r.data),
      }));
    } catch (error) {
      console.error('[SensorDB] Failed to get all readings:', error);
      throw error;
    }
  }

  async markAsSending(ids, batchId) {
    await this.init();
    if (!ids || ids.length === 0) return;

    try {
      const placeholders = ids.map(() => '?').join(',');
      await this.db.runAsync(
        `UPDATE readings SET status = ?, batch_id = ?, last_attempt = ? WHERE id IN (${placeholders})`,
        [ReadingStatus.SENDING, batchId, new Date().toISOString(), ...ids]
      );
    } catch (error) {
      console.error('[SensorDB] Failed to mark as sending:', error);
      throw error;
    }
  }

  async markAsSent(ids) {
    await this.init();
    if (!ids || ids.length === 0) return;

    try {
      const placeholders = ids.map(() => '?').join(',');
      await this.db.runAsync(
        `DELETE FROM readings WHERE id IN (${placeholders})`,
        ids
      );
      console.log('[SensorDB] Deleted', ids.length, 'sent readings');
    } catch (error) {
      console.error('[SensorDB] Failed to delete sent readings:', error);
      throw error;
    }
  }

  async markAsFailed(ids) {
    await this.init();
    if (!ids || ids.length === 0) return;

    try {
      const placeholders = ids.map(() => '?').join(',');
      await this.db.runAsync(
        `UPDATE readings SET status = ?, retry_count = retry_count + 1, batch_id = NULL, last_attempt = ? WHERE id IN (${placeholders})`,
        [ReadingStatus.FAILED, new Date().toISOString(), ...ids]
      );
    } catch (error) {
      console.error('[SensorDB] Failed to mark as failed:', error);
      throw error;
    }
  }

  async resetStuckReadings() {
    await this.init();

    try {
      const result = await this.db.runAsync(
        `UPDATE readings SET status = ?, batch_id = NULL WHERE status = ?`,
        [ReadingStatus.PENDING, ReadingStatus.SENDING]
      );
      if (result.changes > 0) {
        console.log('[SensorDB] Reset', result.changes, 'stuck readings');
      }
    } catch (error) {
      console.error('[SensorDB] Failed to reset stuck readings:', error);
    }
  }

  async getCounts() {
    await this.init();

    try {
      const results = await this.db.getAllAsync(
        `SELECT status, COUNT(*) as count FROM readings GROUP BY status`
      );

      const counts = { pending: 0, sending: 0, failed: 0, total: 0 };
      for (const row of results) {
        counts[row.status] = row.count;
        counts.total += row.count;
      }
      return counts;
    } catch (error) {
      console.error('[SensorDB] Failed to get counts:', error);
      return { pending: 0, sending: 0, failed: 0, total: 0 };
    }
  }

  async cleanupFailedReadings() {
    await this.init();

    try {
      const result = await this.db.runAsync(
        `DELETE FROM readings WHERE status = ? AND retry_count >= 5`,
        [ReadingStatus.FAILED]
      );
      if (result.changes > 0) {
        console.log('[SensorDB] Cleaned up', result.changes, 'failed readings');
      }
    } catch (error) {
      console.error('[SensorDB] Failed to cleanup:', error);
    }
  }

  async clearAll() {
    await this.init();

    try {
      await this.db.runAsync(`DELETE FROM readings`);
      console.log('[SensorDB] Cleared all readings');
    } catch (error) {
      console.error('[SensorDB] Failed to clear:', error);
    }
  }
}

export const sensorDb = new SensorDatabase();
export default sensorDb;
