import Dexie, { type Table } from 'dexie';
import type { PredictionRecord, SavedSlip } from '../slip/model';

class FutebolLabSlipsDb extends Dexie {
  slips!: Table<SavedSlip, string>;
  predictions!: Table<PredictionRecord, string>;

  constructor() {
    super('futebollab-slips');
    this.version(1).stores({
      slips: 'id, createdAt, status',
      predictions: 'id, slipId, matchId, savedAt, resolved',
    });
  }
}

const db = new FutebolLabSlipsDb();

export async function listSlips(): Promise<SavedSlip[]> {
  return db.slips.orderBy('createdAt').reverse().toArray();
}

export async function saveSlip(slip: SavedSlip): Promise<void> {
  await db.slips.put(slip);
}

export async function deleteSlip(slipId: string): Promise<void> {
  await db.transaction('rw', db.slips, db.predictions, async () => {
    await db.slips.delete(slipId);
    await db.predictions.where('slipId').equals(slipId).delete();
  });
}

export async function listPredictions(): Promise<PredictionRecord[]> {
  return db.predictions.orderBy('savedAt').reverse().toArray();
}

export async function savePredictions(predictions: readonly PredictionRecord[]): Promise<void> {
  if (predictions.length > 0) await db.predictions.bulkPut([...predictions]);
}

export async function clearSlipsData(): Promise<void> {
  await Promise.all([db.slips.clear(), db.predictions.clear()]);
}
