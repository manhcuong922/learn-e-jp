import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { addDoc, collection, doc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './auth';
import { newProgress, review, setStatus, type Grade } from './srs';
import { readLocal, removeLocal, writeLocal } from './storage';
import type { ItemType, Progress, QuizResult, Status } from './types';

type ProgressMap = Record<string, Progress>;

interface ProgressValue {
  map: ProgressMap;
  syncing: boolean;
  get: (id: string, type: ItemType) => Progress;
  grade: (id: string, type: ItemType, g: Grade) => void;
  mark: (id: string, type: ItemType, status: Status) => void;
  quizHistory: QuizResult[];
  addQuizResult: (r: QuizResult) => void;
}

const GUEST_KEY = 'lejp:progress:guest';
const QUIZ_KEY = 'lejp:quiz';
const userKey = (uid: string) => `lejp:progress:${uid}`;

const ProgressContext = createContext<ProgressValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const uid = user?.uid ?? null;
  const [map, setMap] = useState<ProgressMap>(() => readLocal(GUEST_KEY, {}));
  const [syncing, setSyncing] = useState(false);
  const [quizHistory, setQuizHistory] = useState<QuizResult[]>(() => readLocal(QUIZ_KEY, []));
  const storageKey = useRef(GUEST_KEY);

  // Đổi tài khoản: nạp tiến độ từ Firestore và gộp tiến độ khách (mục nào ôn gần hơn thì giữ).
  useEffect(() => {
    if (!ready) return;
    if (!uid || !db) {
      storageKey.current = GUEST_KEY;
      setMap(readLocal(GUEST_KEY, {}));
      return;
    }
    const firestore = db;
    let alive = true;
    const key = userKey(uid);
    storageKey.current = key;
    const local: ProgressMap = readLocal(key, {});
    const guest: ProgressMap = readLocal(GUEST_KEY, {});
    setMap(local);
    setSyncing(true);

    (async () => {
      const snap = await getDocs(collection(firestore, 'users', uid, 'progress'));
      const merged: ProgressMap = {};
      snap.forEach((d) => {
        merged[d.id] = d.data() as Progress;
      });
      const changed = new Set<string>();
      for (const p of [...Object.values(local), ...Object.values(guest)]) {
        const remote = merged[p.id];
        if (!remote || p.lastReviewedAt > remote.lastReviewedAt) {
          merged[p.id] = p;
          changed.add(p.id);
        }
      }
      const toPush = [...changed].map((id) => merged[id]);
      for (let i = 0; i < toPush.length; i += 400) {
        const batch = writeBatch(firestore);
        toPush.slice(i, i + 400).forEach((p) => batch.set(doc(firestore, 'users', uid, 'progress', p.id), p));
        await batch.commit();
      }
      removeLocal(GUEST_KEY);
      if (alive) setMap(merged);
    })()
      .catch((e) => console.error('Đồng bộ tiến độ thất bại', e))
      .finally(() => alive && setSyncing(false));

    return () => {
      alive = false;
    };
  }, [uid, ready]);

  useEffect(() => {
    writeLocal(storageKey.current, map);
  }, [map]);

  const save = useCallback(
    (p: Progress) => {
      setMap((m) => ({ ...m, [p.id]: p }));
      if (uid && db) {
        setDoc(doc(db, 'users', uid, 'progress', p.id), p).catch((e) => console.error('Lưu tiến độ thất bại', e));
      }
    },
    [uid],
  );

  const get = useCallback((id: string, type: ItemType) => map[id] ?? newProgress(id, type), [map]);

  const value: ProgressValue = {
    map,
    syncing,
    get,
    grade: (id, type, g) => save(review(get(id, type), g)),
    mark: (id, type, status) => save(setStatus(get(id, type), status)),
    quizHistory,
    addQuizResult: (r) => {
      setQuizHistory((h) => {
        const next = [r, ...h].slice(0, 30);
        writeLocal(QUIZ_KEY, next);
        return next;
      });
      if (uid && db) {
        addDoc(collection(db, 'users', uid, 'quizResults'), r).catch((e) => console.error('Lưu kết quả quiz thất bại', e));
      }
    },
  };

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress phải nằm trong ProgressProvider');
  return ctx;
}
