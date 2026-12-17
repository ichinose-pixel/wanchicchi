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
  /** 評価用の操作（時間を進める・次の段階へ）を設定画面に出す。製品版では false */
  evalMode: true,
};
