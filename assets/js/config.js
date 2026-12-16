/**
 * サイト設定（ここだけを書き換えれば、データの取得元を切り替えられます）
 *
 * dataSource:
 *   'demo'   … data/demo.json（架空データ）を読み込む。mode は "demo" であること
 *   'public' … data/public-data.json（公開承認済みの集計・掲載データ）を読み込む。mode は "production" であること
 *
 * 取得先は必ず同一オリジンの相対パスにします。
 * Googleスプレッドシート・フォーム原本・GASの実行URLを直接指定しないでください。
 */
export const CONFIG = Object.freeze({
  dataSource: 'public',

  endpoints: Object.freeze({
    demo: './data/demo.json',
    public: './data/public-data.json',
  }),

  /**
   * 閲覧数の計測（Googleアナリティクス 4 の測定ID。例：G-XXXXXXXXXX）
   * 空のときは計測しません。本番データ（mode: production）のときだけ動きます。
   */
  analytics: Object.freeze({ measurementId: 'G-F6B1Y6PD2E' }),

  /** 対応するデータスキーマのメジャーバージョン */
  supportedSchemaMajor: 1,

  /**
   * 口コミ投稿先として許可するURL（https・前方一致）。
   * ここに無いURLがデータに入っていても、リンクやボタンは表示しません。
   * 本番前に、実際の投稿先を確認したうえで追加してください。
   */
  reviewUrlAllowlist: Object.freeze([
    'https://g.page/r/',
    'https://search.google.com/local/writereview',
  ]),

  /** 仕事カテゴリ（MY WORK のタブ。表示順） */
  workCategories: Object.freeze(['営業・ご提案', '施工・現場', '受付・サポート']),

  /** 評価ポイント（OUR VALUE の表示順。データに無いタグは末尾に追加されます） */
  tagOrder: Object.freeze(['丁寧な説明', '施工品質', '誠実な対応', '職人の対応', 'スピード', '清掃・配慮']),

  /** お客様の声の取得種別（これ以外はデータ検証で除外） */
  sourceTypes: Object.freeze(['Google口コミ', 'アンケート', '紙アンケート', 'お礼の連絡', 'お客様の声']),
});
