/**
 * 公開前に差し替える項目（docs/release-checklist.md を参照）。
 * 【】のままだと、アプリ内の規約などにそのまま表示される。
 */
export const APP_CONFIG = {
  /** 運営者（事業者）名 */
  operator: "LIDGE株式会社",
  /** お問い合わせ先のメールアドレス。空なら「お問い合わせ」はフォームURLだけを使う */
  supportEmail: "info@lidge.co.jp",
  /** お問い合わせフォームのURL（任意） */
  supportUrl: "",
  /** 規約・ポリシーの制定日 */
  legalDate: "2026年12月17日",
  /**
   * 写真を送る先（同意の画面とプライバシーポリシーに名前を出す。Apple の審査で、外部の AI に送ることと送り先の明示が求められる）。
   * 3D作成の委託先は決まったら名前を入れる（空なら「3Dモデル作成サービスの提供事業者」と書く）
   */
  photoVendors: { analyze: "Anthropic（Claude）", model3d: "Higgsfield" },
  /** 専用の3Dモデルを1回ごとの購入にするか。いまは試験中のため false（無料） */
  paidGeneration: false,
  /** 評価用の操作（時間を進める・次の段階へ）を設定画面に出す。製品版では false */
  evalMode: true,
};
