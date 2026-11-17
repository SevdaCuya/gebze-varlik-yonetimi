/**
 * Gebze Belediyesi Saha Sayım Sistemi — IndexedDB Çevrimdışı Kuyruk Yöneticisi
 * Tarayıcı yerel IndexedDB veritabanında binlerce okutmayı kota sınırına takılmadan
 * ve tarayıcı çerez temizliğinde kaybolmayacak şekilde kalıcı saklar.
 */

export interface OfflineScanItem {
  id?: number;
  auditId: number;
  assetCode: string;
  scannedLocation: string;
  scanSource: string;
  scannedAt: string;
}

const DB_NAME = 'gebze_audit_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'offline_scans';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB desteklenmiyor.'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export const offlineQueueDb = {
  async addScan(item: Omit<OfflineScanItem, 'id'>): Promise<number> {
    try {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.add(item);
        req.onsuccess = () => resolve(req.result as number);
        req.onerror = () => reject(req.error);
      });
    } catch {
      // IndexedDB açılamazsa fallback: localStorage
      const existing: OfflineScanItem[] = JSON.parse(localStorage.getItem('gebze_offline_audit_scans') || '[]');
      const newId = Date.now() + Math.floor(Math.random() * 1000);
      existing.push({ ...item, id: newId });
      localStorage.setItem('gebze_offline_audit_scans', JSON.stringify(existing));
      return newId;
    }
  },

  async getAllScans(auditId?: number): Promise<OfflineScanItem[]> {
    try {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          let list = req.result as OfflineScanItem[];
          if (auditId != null) {
            list = list.filter((s) => s.auditId === auditId);
          }
          resolve(list);
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      const existing: OfflineScanItem[] = JSON.parse(localStorage.getItem('gebze_offline_audit_scans') || '[]');
      if (auditId != null) {
        return existing.filter((s) => s.auditId === auditId);
      }
      return existing;
    }
  },

  async removeScan(id: number): Promise<void> {
    try {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(id);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      const existing: OfflineScanItem[] = JSON.parse(localStorage.getItem('gebze_offline_audit_scans') || '[]');
      const filtered = existing.filter((s) => s.id !== id);
      localStorage.setItem('gebze_offline_audit_scans', JSON.stringify(filtered));
    }
  },

  async clearAll(auditId?: number): Promise<void> {
    try {
      const db = await openDb();
      if (auditId == null) {
        return new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const req = store.clear();
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
      } else {
        const scans = await this.getAllScans(auditId);
        for (const scan of scans) {
          if (scan.id != null) await this.removeScan(scan.id);
        }
      }
    } catch {
      if (auditId == null) {
        localStorage.removeItem('gebze_offline_audit_scans');
      } else {
        const existing: OfflineScanItem[] = JSON.parse(localStorage.getItem('gebze_offline_audit_scans') || '[]');
        const filtered = existing.filter((s) => s.auditId !== auditId);
        localStorage.setItem('gebze_offline_audit_scans', JSON.stringify(filtered));
      }
    }
  },
};
