import * as SQLite from 'expo-sqlite';
import { VisitedCell } from './types';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('mapaviajes.db').then(async (db) => {
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS visited (
          cell TEXT PRIMARY KEY,
          lng REAL NOT NULL,
          lat REAL NOT NULL,
          city TEXT,
          ts INTEGER NOT NULL
        );
      `);
      return db;
    });
  }
  return dbPromise;
}

export async function loadAllVisited(): Promise<VisitedCell[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<VisitedCell>(
    'SELECT cell, lng, lat, city FROM visited'
  );
  return rows;
}

export async function insertVisited(cells: VisitedCell[]): Promise<void> {
  if (cells.length === 0) return;
  const db = await getDb();
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    for (const c of cells) {
      await db.runAsync(
        'INSERT OR IGNORE INTO visited (cell, lng, lat, city, ts) VALUES (?, ?, ?, ?, ?)',
        c.cell,
        c.lng,
        c.lat,
        c.city,
        now
      );
    }
  });
}

export async function deleteCity(cityKey: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM visited WHERE city = ?', cityKey);
}

export async function deleteAll(): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM visited');
}
