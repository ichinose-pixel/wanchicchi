/**
 * おでかけ：行き先へ出かけて、においをかいで、おみやげを見つけて、帰ってくる。
 * 帰ってきたときに、おさんぽと同じように「ごきげん」が上がり「げんき」が減る。
 */
import { checkMilestones, earn, log, nowFor, tick, type ActionResult } from "./game";
import { canGo, placeById, type PlaceId } from "./places";
import { findSouvenir, type Souvenir } from "./souvenirs";
import type { Pet } from "./types";

/** 1回のおでかけで見つけられるおみやげの数 */
export const FINDS_PER_OUTING = 3;

const clamp = (v: number) => Math.max(0, Math.min(100, v));

/** 出かける */
export function goOut(pet: Pet, id: PlaceId): ActionResult {
  const now = nowFor(pet);
  const p = tick(pet, now);
  const place = placeById(id);
  if (!place) return { pet: p, say: "", ok: false };
  const can = canGo(p.stage, place);
  if (!can.ok) return { pet: p, say: can.why, ok: false };
  if (p.sleeping) return { pet: p, say: `${p.name}はすやすや眠っている…`, ok: false };
  if (p.stats.energy < 25) return { pet: p, say: "ちょっとつかれた…ひとやすみしてからね", ok: false };
  return { pet: { ...p, outing: { place: id, at: now, finds: 0 } }, say: place.arrive, ok: true };
}

/** においをかいで、何か見つける（1回のおでかけで FINDS_PER_OUTING まで） */
export function sniff(pet: Pet, rand: () => number = Math.random): ActionResult & { souvenir?: Souvenir; isNew?: boolean } {
  const o = pet.outing;
  if (!o) return { pet, say: "", ok: false };
  if (o.finds >= FINDS_PER_OUTING) return { pet, say: "くんくん…もう なにもないみたい", ok: false };
  const now = nowFor(pet);
  const gift = findSouvenir(now, pet.souvenirs, rand, o.place);
  const isNew = !pet.souvenirs[gift.id];
  const next = log(
    { ...pet, souvenirs: { ...pet.souvenirs, [gift.id]: (pet.souvenirs[gift.id] ?? 0) + 1 }, outing: { ...o, finds: o.finds + 1 } },
    now,
    `おみやげ：${gift.label}。${gift.text}。`,
  );
  return { pet: checkMilestones(next, now), say: isNew ? `みつけた！「${gift.label}」` : `また「${gift.label}」みつけた！`, ok: true, souvenir: gift, isNew };
}

/** 帰ってくる（おさんぽをしたことになる） */
export const OUTING_BONES = 10;
export const FIND_BONES = 5;

export function comeHome(pet: Pet): ActionResult & { bones?: number } {
  const o = pet.outing;
  if (!o) return { pet, say: "", ok: false };
  const now = nowFor(pet);
  const p = tick(pet, now);
  const place = placeById(o.place)!;
  const firstToday = new Date(p.lastWalkAt).toDateString() !== new Date(now).toDateString();
  const s = { ...p.stats };
  s.happy = clamp(s.happy + 30);
  s.energy = clamp(s.energy - 25);
  s.hunger = clamp(s.hunger - 12);
  s.clean = clamp(s.clean - 15);
  const next = log(
    {
      ...p,
      stats: s,
      outing: null,
      lastWalkAt: now,
      counts: { ...p.counts, walk: p.counts.walk + 1 },
      bond: p.bond + (firstToday ? 8 : 4),
      placeVisits: { ...p.placeVisits, [o.place]: (p.placeVisits[o.place] ?? 0) + 1 },
    },
    now,
    `${place.diary}。`,
  );
  // おでかけのほね：行っただけで10、見つけたもの1つにつき5
  const bones = OUTING_BONES + FIND_BONES * o.finds;
  const paid = earn(next, bones, "other", now).pet;
  return { pet: checkMilestones(paid, now), say: `ただいま！たのしかった！（ほね +${bones}）`, ok: true, bones };
}
