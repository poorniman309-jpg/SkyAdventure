import {
  getFirestore, doc, getDoc, setDoc, collection,
  query, orderBy, limit, getDocs, serverTimestamp
} from "firebase/firestore";
import { app, authEnabled } from "./auth.js";

const db = authEnabled ? getFirestore(app) : null;
const KEY = "templeDashBest";

export function localBest() {
  try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; }
}

export function saveLocalBest(score) {
  const best = Math.max(localBest(), score);
  try { localStorage.setItem(KEY, String(best)); } catch { /* storage blocked */ }
  return best;
}

// One document per player, only replaced when the new score is higher.
export async function submitScore(user, score) {
  if (!db || !user) return;
  const ref = doc(db, "scores", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists() && snap.data().best >= score) return;
  await setDoc(ref, {
    name: user.email.split("@")[0],   // only the part before @ is shown publicly
    best: Math.floor(score),
    updatedAt: serverTimestamp()
  });
}

export async function topScores(n = 5) {
  if (!db) return [];
  const q = query(collection(db, "scores"), orderBy("best", "desc"), limit(n));
  return (await getDocs(q)).docs.map((d) => d.data());
}
