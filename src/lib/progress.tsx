import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { addDoc, collection, doc, getDoc, getDocs, setDoc, writeBatch, type Firestore } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './auth';
import { bump, dateKey, mergeActivity, type ActivityDay, type ActivityMap } from './activity';
import { newProgress, review, setStatus, type Grade } from './srs';
import { readLocal, removeLocal, writeLocal } from './storage';
import type { Plan } from './plan';
import type { ItemType, Pair, Progress, QuizResult, Status } from './types';

type ProgressMap = Record<string, Progress>;
type PlanMap = Partial<Record<Pair, Plan | null>>;

export interface ReadingResult {
  best: number;
  total: number;
  at: number;
}
type ReadingMap = Record<string, ReadingResult>;

/** Dữ liệu phụ của người học: nhật ký theo ngày, kế hoạch theo cặp ngôn ngữ, kết quả đọc hiểu. */
interface Meta {
  activity: ActivityMap;
  plans: PlanMap;
  readings: ReadingMap;
}

interface ProgressValue {
  map: ProgressMap;
  syncing: boolean;
  get: (id: string, type: ItemType) => Progress;
  grade: (id: string, type: ItemType, g: Grade) => void;
  mark: (id: string, type: ItemType, status: Status) => void;
  quizHistory: QuizResult[];
  addQuizResult: (r: QuizResult) => void;
  activity: ActivityMap;
  plans: PlanMap;
  setPlan: (pair: Pair, plan: Plan | null) => void;
  readings: ReadingMap;
  saveReading: (id: string, score: number, total: number) => void;
}

const QUIZ_KEY = 'lejp:quiz';
const EMPTY_META: Meta = { activity: {}, plans: {}, readings: {} };
const META_SYNC_DELAY_MS = 1500;
const BATCH_LIMIT = 400;
const progressKey = (uid: string | null) => `lejp:progress:${uid ?? 'guest'}`;
const metaKey = (uid: string | null) => `lejp:meta:${uid ?? 'guest'}`;

const ProgressContext = createContext<ProgressValue | null>(null);

/** Gộp kế hoạch: giữ bản tạo sau cùng của mỗi cặp. */
function mergePlans(a: PlanMap, b: PlanMap): PlanMap {
  const out: PlanMap = { ...a };
  for (const [pair, plan] of Object.entries(b) as [Pair, Plan | null][]) {
    const cur = out[pair];
    if (cur === undefined || (plan && (!cur || plan.createdAt > cur.createdAt))) out[pair] = plan;
  }
  return out;
}

/** Gộp kết quả đọc hiểu: giữ điểm cao nhất. */
function mergeReadings(a: ReadingMap = {}, b: ReadingMap = {}): ReadingMap {
  const out: ReadingMap = { ...a };
  for (const [id, r] of Object.entries(b)) if (!out[id] || r.best > out[id].best) out[id] = r;
  return out;
}

/** Gộp tiến độ: mục nào ôn gần hơn thì giữ; trả về các mục cần đẩy lên. */
function mergeProgress(remote: ProgressMap, locals: ProgressMap[]): { merged: ProgressMap; changed: Progress[] } {
  const merged: ProgressMap = { ...remote };
  const changed = new Map<string, Progress>();
  for (const local of locals) {
    for (const p of Object.values(local)) {
      const r = merged[p.id];
      if (!r || p.lastReviewedAt > r.lastReviewedAt) {
        merged[p.id] = p;
        changed.set(p.id, p);
      }
    }
  }
  return { merged, changed: [...changed.values()] };
}

async function pushProgress(firestore: Firestore, uid: string, list: Progress[]) {
  for (let i = 0; i < list.length; i += BATCH_LIMIT) {
    const batch = writeBatch(firestore);
    list.slice(i, i + BATCH_LIMIT).forEach((p) => batch.set(doc(firestore, 'users', uid, 'progress', p.id), p));
    await batch.commit();
  }
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const uid = user?.uid ?? null;
  const [map, setMap] = useState<ProgressMap>(() => readLocal(progressKey(null), {}));
  const [meta, setMeta] = useState<Meta>(() => readLocal(metaKey(null), EMPTY_META));
  const [syncing, setSyncing] = useState(false);
  const [quizHistory, setQuizHistory] = useState<QuizResult[]>(() => readLocal(QUIZ_KEY, []));
  const owner = useRef<string | null>(null);
  const loaded = useRef(false);

  // Đổi tài khoản: nạp từ Firestore và gộp dữ liệu học ở chế độ khách.
  useEffect(() => {
    if (!ready) return;
    owner.current = uid;
    loaded.current = false;
    if (!uid || !db) {
      setMap(readLocal(progressKey(null), {}));
      setMeta(readLocal(metaKey(null), EMPTY_META));
      loaded.current = true;
      return;
    }
    const firestore = db;
    let alive = true;
    const localProgress: ProgressMap = readLocal(progressKey(uid), {});
    const guestProgress: ProgressMap = readLocal(progressKey(null), {});
    const localMeta: Meta = readLocal(metaKey(uid), EMPTY_META);
    const guestMeta: Meta = readLocal(metaKey(null), EMPTY_META);
    setMap(localProgress);
    setMeta(localMeta);
    setSyncing(true);

    (async () => {
      const [snap, userDoc] = await Promise.all([
        getDocs(collection(firestore, 'users', uid, 'progress')),
        getDoc(doc(firestore, 'users', uid)),
      ]);
      const remote: ProgressMap = {};
      snap.forEach((d) => {
        remote[d.id] = d.data() as Progress;
      });
      const { merged, changed } = mergeProgress(remote, [localProgress, guestProgress]);
      await pushProgress(firestore, uid, changed);

      const remoteMeta = userDoc.data() ?? {};
      const mergedMeta: Meta = {
        activity: mergeActivity(mergeActivity(remoteMeta.activity ?? {}, localMeta.activity), guestMeta.activity),
        plans: mergePlans(mergePlans(remoteMeta.plans ?? {}, localMeta.plans), guestMeta.plans),
        readings: mergeReadings(mergeReadings(remoteMeta.readings, localMeta.readings), guestMeta.readings),
      };
      removeLocal(progressKey(null));
      removeLocal(metaKey(null));
      if (!alive) return;
      setMap(merged);
      setMeta(mergedMeta);
      loaded.current = true;
    })()
      .catch((e) => console.error('Đồng bộ tiến độ thất bại', e))
      .finally(() => alive && setSyncing(false));

    return () => {
      alive = false;
    };
  }, [uid, ready]);

  useEffect(() => {
    writeLocal(progressKey(owner.current), map);
  }, [map]);

  // Lưu nhật ký + kế hoạch: trên máy ngay, lên Firestore sau một nhịp (gom nhiều lần ôn liên tiếp).
  useEffect(() => {
    writeLocal(metaKey(owner.current), meta);
    if (!uid || !db || !loaded.current) return;
    const firestore = db;
    const timer = setTimeout(() => {
      setDoc(doc(firestore, 'users', uid), { activity: meta.activity, plans: meta.plans, readings: meta.readings ?? {} }, { merge: true }).catch((e) =>
        console.error('Lưu nhật ký học thất bại', e),
      );
    }, META_SYNC_DELAY_MS);
    return () => clearTimeout(timer);
  }, [meta, uid]);

  const save = useCallback(
    (p: Progress) => {
      setMap((m) => ({ ...m, [p.id]: p }));
      if (uid && db) {
        setDoc(doc(db, 'users', uid, 'progress', p.id), p).catch((e) => console.error('Lưu tiến độ thất bại', e));
      }
    },
    [uid],
  );

  const log = useCallback((add: Partial<ActivityDay>) => {
    setMeta((m) => ({ ...m, activity: bump(m.activity, dateKey(), add) }));
  }, []);

  const get = useCallback((id: string, type: ItemType) => map[id] ?? newProgress(id, type), [map]);

  const value: ProgressValue = {
    map,
    syncing,
    get,
    grade: (id, type, g) => {
      const before = get(id, type);
      save(review(before, g));
      log({ reviews: 1, learned: before.status === 'new' ? 1 : 0 });
    },
    mark: (id, type, status) => {
      const before = get(id, type);
      save(setStatus(before, status));
      if (before.status === 'new' && status !== 'new') log({ learned: 1 });
    },
    quizHistory,
    addQuizResult: (r) => {
      setQuizHistory((h) => {
        const next = [r, ...h].slice(0, 30);
        writeLocal(QUIZ_KEY, next);
        return next;
      });
      log({ quizzes: 1 });
      if (uid && db) {
        addDoc(collection(db, 'users', uid, 'quizResults'), r).catch((e) => console.error('Lưu kết quả quiz thất bại', e));
      }
    },
    activity: meta.activity,
    plans: meta.plans,
    setPlan: (pair, plan) => setMeta((m) => ({ ...m, plans: { ...m.plans, [pair]: plan } })),
    readings: meta.readings ?? {},
    saveReading: (id, score, total) =>
      setMeta((m) => ({ ...m, readings: mergeReadings(m.readings, { [id]: { best: score, total, at: Date.now() } }) })),
  };

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress phải nằm trong ProgressProvider');
  return ctx;
}
