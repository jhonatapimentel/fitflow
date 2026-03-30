import { create } from 'zustand';
import { getDatabase } from '../db/database';
import { BodyRecord } from '../types';
import { getLocalToday } from '../utils/date';

interface BodyState {
  currentWeight: number | null;
  records: BodyRecord[];
  loadRecords: (userId: number) => Promise<void>;
  addRecord: (userId: number, weight: number, bodyFat?: number) => Promise<void>;
}

export const useBodyStore = create<BodyState>((set) => ({
  currentWeight: null,
  records: [],

  loadRecords: async (userId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      const records = await db.getAllAsync<BodyRecord>(
        'SELECT * FROM body_records WHERE user_id = ? ORDER BY date DESC',
        [userId]
      );

      const currentWeight = records.length > 0 ? records[0].weight : null;
      set({ records, currentWeight });
    } catch (error) {
      console.error('Load records error:', error);
    }
  },

  addRecord: async (userId: number, weight: number, bodyFat?: number): Promise<void> => {
    try {
      const db = await getDatabase();
      const today = getLocalToday();

      const result = await db.runAsync(
        'INSERT INTO body_records (user_id, weight, body_fat, date) VALUES (?, ?, ?, ?)',
        [userId, weight, bodyFat ?? null, today]
      );

      const newRecord: BodyRecord = {
        id: result.lastInsertRowId,
        userId,
        weight,
        bodyFat,
        date: today,
      };

      set((state) => ({
        records: [newRecord, ...state.records],
        currentWeight: weight,
      }));
    } catch (error) {
      console.error('Add record error:', error);
    }
  },
}));
