/** 写真の読み取り・3Dモデル作成のサーバー（EXPO_PUBLIC_ANALYZE_URL）。未設定なら写真を端末の外へ出さない */
const API_URL = process.env.EXPO_PUBLIC_ANALYZE_URL;

/** 写真を送るサーバーがあるか */
export const hasServer = !!API_URL;
/** サーバーのURL（末尾の / なし） */
export const serverUrl = (API_URL ?? "").replace(/\/$/, "");
