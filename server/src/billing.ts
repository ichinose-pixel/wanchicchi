/**
 * 生成1回ぶんのクレジット（あとでアプリ内課金にする。いまは試験中なので無料）。
 *
 * BILLING=off（いま）：だれでも無料で作れる。使った記録だけ残す。
 * BILLING=on（あとで）：端末ごとのクレジットを1つ使って作る。失敗したらクレジットを戻す。
 *   クレジットは、アプリ内課金（消耗型）の購入を App Store で確かめてから足す（redeem）。
 *   購入の確かめ（App Store Server API の署名付き取引の検証）はまだ作っていないので、BILLING=on にすると作成を止める。
 */
import { HttpError } from "./http.js";
import { get, put, serial } from "./store.js";

export const billingOn = process.env.BILLING === "on";

type Wallet = { credits: number; used: number; refunded: number };
const empty: Wallet = { credits: 0, used: 0, refunded: 0 };

/** 作る前：クレジットを1つ使う（無料の間は記録だけ） */
export function spend(owner: string): Promise<void> {
  return serial(`wallet:${owner}`, async () => {
    const w = (await get<Wallet>("wallets", owner)) ?? empty;
    if (billingOn) {
      throw new HttpError(503, "購入の確認がまだ用意できていないため、いまは作れません");
      // 購入の確かめができたら：if (w.credits < 1) throw new HttpError(402, "クレジットがありません"); w.credits--;
    }
    await put("wallets", owner, { ...w, used: w.used + 1 });
  });
}

/** 作れなかったとき：使ったクレジットを戻す（無料の間は記録だけ） */
export function refund(owner: string): Promise<void> {
  return serial(`wallet:${owner}`, async () => {
    const w = (await get<Wallet>("wallets", owner)) ?? empty;
    await put("wallets", owner, { ...w, credits: billingOn ? w.credits + 1 : w.credits, refunded: w.refunded + 1 });
  });
}
