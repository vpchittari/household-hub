import type { Fix, Tx } from '../../src/core/money/csv'

/**
 * Where transactions live: this browser's IndexedDB, on this Mac only.
 * Nothing here is sent anywhere. Clearing the browser's site data deletes it,
 * so Import → Back up saves a copy you can restore.
 */

const DB_NAME = 'money'
const TXS = 'txs'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(TXS)) req.result.createObjectStore(TXS, { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(TXS, mode)
        const req = work(tx.objectStore(TXS))
        tx.oncomplete = () => resolve(req ? req.result : undefined)
        tx.onerror = () => reject(tx.error)
      }),
  )
}

export const loadTxs = async (): Promise<Tx[]> => ((await run('readonly', (s) => s.getAll())) as Tx[] | undefined) ?? []

export const saveTxs = (txs: Tx[]) =>
  run('readwrite', (s) => {
    for (const t of txs) s.put(t)
  })

export const clearTxs = () => run('readwrite', (s) => s.clear())

/** Which card a Chase file is, by the 4 digits in its name ("Chase7731…" → Prime). */
const CARDS_KEY = 'money.chase-cards'
export const rememberedCard = (digits: string | null): string | null => (digits ? (JSON.parse(localStorage.getItem(CARDS_KEY) ?? '{}')[digits] ?? null) : null)
export function rememberCard(digits: string | null, account: string) {
  if (!digits) return
  const all = JSON.parse(localStorage.getItem(CARDS_KEY) ?? '{}')
  localStorage.setItem(CARDS_KEY, JSON.stringify({ ...all, [digits]: account }))
}

/** A backup file's contents. */
export type Backup = { app: 'money'; version: 1; saved: string; txs: Tx[] }

export function readBackup(text: string): Tx[] {
  const data = JSON.parse(text) as Partial<Backup>
  if (data.app !== 'money' || !Array.isArray(data.txs)) throw new Error("That isn't a Money backup file.")
  return data.txs.filter((t) => t && typeof t.id === 'string' && typeof t.amount === 'number' && typeof t.date === 'string')
}

export type { Fix, Tx }

// The day each card's statement closes (e.g. Prime: 22), for "Pay your cards".
const CLOSE_KEY = 'money.close-days'
export const closeDays = (): Record<string, number> => JSON.parse(localStorage.getItem(CLOSE_KEY) ?? '{}')
export function saveCloseDay(account: string, day: number): Record<string, number> {
  const all = { ...closeDays(), [account]: day }
  localStorage.setItem(CLOSE_KEY, JSON.stringify(all))
  return all
}

// Cards hidden from "Pay your cards" (ones you don't use any more).
const HIDDEN_KEY = 'money.hidden-cards'
export const hiddenCards = (): string[] => JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '[]')
export function saveHiddenCards(cards: string[]): string[] {
  const list = [...new Set(cards)]
  localStorage.setItem(HIDDEN_KEY, JSON.stringify(list))
  return list
}
