import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { getDatabase } from '../db/database';

const SESSION_KEY = 'fitflow_user_id';

export type UserSex = 'male' | 'female';

interface User {
  id: number;
  name: string;
  email: string;
  height?: number;
  sex?: UserSex;
  favoriteBadges?: string[];
  profilePhoto?: string;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  localLogin: (name: string) => Promise<boolean>;
  login: (email: string, password: string) => Promise<boolean>;
  register: (name: string, email: string, password: string) => Promise<boolean>;
  updateHeight: (height: number) => Promise<void>;
  updateProfile: (data: { height?: number; sex?: UserSex }) => Promise<void>;
  updateFavoriteBadges: (badgeIds: string[]) => Promise<void>;
  updateProfilePhoto: (uri: string) => Promise<void>;
  logout: () => Promise<void>;
  loadSession: () => Promise<void>;
}

type UserRow = {
  id: number;
  name: string;
  email: string;
  height: number | null;
  sex: string | null;
  favorite_badges: string | null;
  profile_photo: string | null;
};

function rowToUser(row: UserRow): User {
  let favoriteBadges: string[] | undefined;
  if (row.favorite_badges) {
    try { favoriteBadges = JSON.parse(row.favorite_badges); } catch { /* ignore */ }
  }
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    height: row.height ?? undefined,
    sex: (row.sex as UserSex) ?? undefined,
    favoriteBadges,
    profilePhoto: row.profile_photo ?? undefined,
  };
}

const SELECT_USER = 'SELECT id, name, email, height, sex, favorite_badges, profile_photo FROM users';

const HASH_PREFIX = 'sha256$';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password: string, salt = toHex(Crypto.getRandomBytes(16))): Promise<string> {
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, salt + password);
  return `${HASH_PREFIX}${salt}$${digest}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (stored.startsWith(HASH_PREFIX)) {
    const salt = stored.slice(HASH_PREFIX.length).split('$')[0];
    return (await hashPassword(password, salt)) === stored;
  }
  return stored !== '' && btoa(password) === stored;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,

  localLogin: async (name: string): Promise<boolean> => {
    try {
      const db = await getDatabase();
      const trimmedName = name.trim();
      const localEmail = `local_${trimmedName.toLowerCase().replace(/\s+/g, '_')}@local`;

      let row = await db.getFirstAsync<UserRow>(
        `${SELECT_USER} WHERE email = ?`,
        [localEmail]
      );

      if (!row) {
        const now = new Date().toISOString();
        const result = await db.runAsync(
          'INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)',
          [trimmedName, localEmail, '', now]
        );
        row = { id: result.lastInsertRowId, name: trimmedName, email: localEmail, height: null, sex: null, favorite_badges: null, profile_photo: null };
      }

      await AsyncStorage.setItem(SESSION_KEY, String(row.id));
      set({ user: rowToUser(row), isAuthenticated: true });
      return true;
    } catch (error) {
      console.error('Local login error:', error);
      return false;
    }
  },

  login: async (email: string, password: string): Promise<boolean> => {
    try {
      const db = await getDatabase();
      const row = await db.getFirstAsync<UserRow & { password_hash: string }>(
        `SELECT id, name, email, height, sex, favorite_badges, profile_photo, password_hash FROM users WHERE email = ?`,
        [email]
      );

      if (!row || !(await verifyPassword(password, row.password_hash))) return false;

      if (!row.password_hash.startsWith(HASH_PREFIX)) {
        await db.runAsync('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(password), row.id]);
      }

      await AsyncStorage.setItem(SESSION_KEY, String(row.id));
      set({ user: rowToUser(row), isAuthenticated: true });
      return true;
    } catch (error) {
      console.error('Login error:', error);
      return false;
    }
  },

  register: async (name: string, email: string, password: string): Promise<boolean> => {
    try {
      const db = await getDatabase();
      const passwordHash = await hashPassword(password);
      const now = new Date().toISOString();

      const existing = await db.getFirstAsync<{ id: number }>(
        'SELECT id FROM users WHERE email = ?',
        [email]
      );

      if (existing) return false;

      const result = await db.runAsync(
        'INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)',
        [name, email, passwordHash, now]
      );

      const userId = result.lastInsertRowId;
      await AsyncStorage.setItem(SESSION_KEY, String(userId));
      set({ user: { id: userId, name, email }, isAuthenticated: true });
      return true;
    } catch (error) {
      console.error('Register error:', error);
      return false;
    }
  },

  updateHeight: async (height: number): Promise<void> => {
    try {
      const user = useAuthStore.getState().user;
      if (!user) return;
      const db = await getDatabase();
      await db.runAsync('UPDATE users SET height = ? WHERE id = ?', [height, user.id]);
      set({ user: { ...user, height } });
    } catch (error) {
      console.error('Update height error:', error);
    }
  },

  updateProfile: async (data: { height?: number; sex?: UserSex }): Promise<void> => {
    try {
      const user = useAuthStore.getState().user;
      if (!user) return;
      const db = await getDatabase();
      const fields: string[] = [];
      const values: (string | number)[] = [];
      if (data.height !== undefined) { fields.push('height = ?'); values.push(data.height); }
      if (data.sex !== undefined) { fields.push('sex = ?'); values.push(data.sex); }
      if (fields.length === 0) return;
      values.push(user.id);
      await db.runAsync(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
      set({ user: { ...user, ...data } });
    } catch (error) {
      console.error('Update profile error:', error);
    }
  },

  updateFavoriteBadges: async (badgeIds: string[]): Promise<void> => {
    try {
      const user = useAuthStore.getState().user;
      if (!user) return;
      const db = await getDatabase();
      const json = JSON.stringify(badgeIds);
      await db.runAsync('UPDATE users SET favorite_badges = ? WHERE id = ?', [json, user.id]);
      set({ user: { ...user, favoriteBadges: badgeIds } });
    } catch (error) {
      console.error('Update favorite badges error:', error);
    }
  },

  updateProfilePhoto: async (uri: string): Promise<void> => {
    try {
      const user = useAuthStore.getState().user;
      if (!user) return;
      const db = await getDatabase();
      await db.runAsync('UPDATE users SET profile_photo = ? WHERE id = ?', [uri, user.id]);
      set({ user: { ...user, profilePhoto: uri } });
    } catch (error) {
      console.error('Update profile photo error:', error);
    }
  },

  logout: async (): Promise<void> => {
    try {
      await AsyncStorage.removeItem(SESSION_KEY);
      set({ user: null, isAuthenticated: false });
    } catch (error) {
      console.error('Logout error:', error);
    }
  },

  loadSession: async (): Promise<void> => {
    try {
      set({ isLoading: true });
      const storedId = await AsyncStorage.getItem(SESSION_KEY);

      if (!storedId) {
        set({ user: null, isAuthenticated: false, isLoading: false });
        return;
      }

      const db = await getDatabase();
      const row = await db.getFirstAsync<UserRow>(
        `${SELECT_USER} WHERE id = ?`,
        [Number(storedId)]
      );

      if (row) {
        set({ user: rowToUser(row), isAuthenticated: true, isLoading: false });
      } else {
        await AsyncStorage.removeItem(SESSION_KEY);
        set({ user: null, isAuthenticated: false, isLoading: false });
      }
    } catch (error) {
      console.error('Load session error:', error);
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },
}));
