// 해외 언어 페이지(/en/ /ja/ /es/ /zh/ /vi/) — 2026-12-19 사용자 «선행쌤도 킹수학처럼 전세계 언어로 전세계에 노출»
// 싣는 게임 = 글을 못 읽어도 시작 단추 하나로 바로 노는 것만(배포본에서 «시작» 누른 뒤 화면 실측 · 칸채움은 문제 풀기 관문이라 뺌).
// 게임 화면은 한국어 그대로다 — 페이지에 그 사실을 적는다. 멀티 방은 korea 서버 비용이라 혼자 하는 판이 되는 것만.
// 🔒 tests/global-pages.test.ts — 언어·게임·글자 칸이 빠지면 빨강
import { learningSites } from './projects'

export const GLOBAL_LANGS = ['en', 'ja', 'es', 'zh', 'vi'] as const
export type GlobalLang = (typeof GLOBAL_LANGS)[number]

/** hreflang 값(zh = 간체) */
export const HREFLANG: Record<GlobalLang, string> = { en: 'en', ja: 'ja', es: 'es', zh: 'zh-Hans', vi: 'vi' }
export const LANG_LABEL: Record<GlobalLang, string> = { en: 'English', ja: '日本語', es: 'Español', zh: '简体中文', vi: 'Tiếng Việt' }

interface UiText {
  title: string
  description: string
  h1: string
  lead: string
  note: string
  play: string
  madeBy: string
  korean: string
}

// 🚫 «게임»에 해당하는 낱말(game·ゲーム·游戏·juego·trò chơi) 금지 — 학교 망 필터가 사이트째 «게임»으로 분류해 막는다(2026-10-26).
//   «놀이·퍼즐·활동»으로 · 🔒 tools/check-filter-words.mjs(언어판 포함) · tests/global-pages.test.ts
export const UI: Record<GlobalLang, UiText> = {
  en: {
    title: 'Free Classroom Puzzles & Play Activities — no sign-up',
    description: 'Free browser puzzles and play activities made by an elementary school teacher in Korea: screw puzzles, color sort, parking escape, mazes, bottle flip, Go and more. No install, no sign-up — works on phones, tablets and PCs.',
    h1: 'Free classroom puzzles and play, ready in one click',
    lead: 'Made by an elementary school teacher in Korea for kids in class. No install, no sign-up — open one and press the big start button.',
    note: 'The screens inside are in Korean, but everything here was picked because you can play just by looking — no reading needed.',
    play: 'Play',
    madeBy: 'Made by Sunhaeng-ssam, a teacher in Korea',
    korean: '한국어',
  },
  ja: {
    title: '無料の教室パズル・あそび — 登録不要',
    description: '韓国の小学校の先生が作った無料のブラウザパズルとあそび。ネジ外し、色分け、駐車場脱出、迷路、ペットボトルフリップ、囲碁など。インストール・登録不要、スマホ・タブレット・PCで遊べます。',
    h1: 'すぐに遊べる無料の教室パズル・あそび',
    lead: '韓国の小学校の先生が授業で子どもたちのために作りました。インストールも登録もいりません。開いて大きなスタートボタンを押すだけ。',
    note: '中の画面は韓国語ですが、文字を読まなくても見ただけで遊べるものだけを選んでいます。',
    play: '遊ぶ',
    madeBy: '韓国の先生「ソンヘンセム」が作りました',
    korean: '한국어',
  },
  es: {
    title: 'Puzles y actividades de aula gratis — sin registro',
    description: 'Puzles y actividades gratis para el navegador creados por un maestro de primaria en Corea: tornillos, ordenar colores, escapar del aparcamiento, laberintos, voltear botellas, Go y más. Sin instalar ni registrarse; funciona en móvil, tableta y PC.',
    h1: 'Puzles y actividades de aula gratis, al instante',
    lead: 'Creados por un maestro de primaria en Corea para sus alumnos. Sin instalar, sin registrarse: abre uno y pulsa el botón grande de inicio.',
    note: 'Las pantallas están en coreano, pero todo lo que hay aquí se eligió porque se puede jugar solo mirando, sin necesidad de leer.',
    play: 'Jugar',
    madeBy: 'Hecho por Sunhaeng-ssam, un maestro de Corea',
    korean: '한국어',
  },
  zh: {
    title: '免费课堂益智谜题与小活动 — 无需注册',
    description: '韩国小学老师制作的免费网页益智谜题与小活动：拧螺丝、颜色分类、停车场逃脱、迷宫、翻水瓶、围棋等。无需安装、无需注册，手机、平板、电脑都能玩。',
    h1: '打开就能玩的免费课堂谜题与小活动',
    lead: '由韩国一位小学老师为课堂上的孩子们制作。无需安装，无需注册——打开后按下大大的开始按钮即可。',
    note: '里面的画面是韩语的，但这里挑选的都是不用读文字、看一眼就会玩的。',
    play: '开始玩',
    madeBy: '韩国老师“先行老师”制作',
    korean: '한국어',
  },
  vi: {
    title: 'Câu đố & hoạt động lớp học miễn phí — không cần đăng ký',
    description: 'Câu đố và hoạt động miễn phí trên trình duyệt do một giáo viên tiểu học ở Hàn Quốc làm: tháo ốc vít, xếp màu, thoát bãi đỗ xe, mê cung, lật chai nước, cờ vây và nhiều hơn nữa. Không cần cài đặt hay đăng ký, dùng được trên điện thoại, máy tính bảng và máy tính.',
    h1: 'Câu đố và hoạt động lớp học miễn phí, mở là chơi',
    lead: 'Do một giáo viên tiểu học ở Hàn Quốc làm cho học sinh trong lớp. Không cài đặt, không đăng ký — mở ra và bấm nút bắt đầu thật to.',
    note: 'Màn hình bên trong bằng tiếng Hàn, nhưng ở đây chỉ chọn những thứ chỉ cần nhìn là chơi được, không cần đọc chữ.',
    play: 'Chơi',
    madeBy: 'Do Sunhaeng-ssam, một giáo viên ở Hàn Quốc, làm',
    korean: '한국어',
  },
}

type Txt = Record<GlobalLang, [name: string, line: string]>

/** 게임 slug → 언어별 [이름, 한 줄]. 순서 = 페이지 순서. 하는 일은 배포본에서 «시작» 누른 화면으로 확인(2026-12-19). */
export const GLOBAL_GAMES: { slug: string; t: Txt }[] = [
  { slug: 'unscrew-puzzle', t: {
    en: ['Unscrew Puzzle', 'Tap the screws in the right order until every plate falls.'],
    ja: ['ネジ外しパズル', '順番を考えてネジを外し、板を全部落とそう。'],
    es: ['Puzle de tornillos', 'Quita los tornillos en el orden correcto hasta que caigan todas las placas.'],
    zh: ['拧螺丝', '按正确顺序拧下螺丝，让所有木板掉下去。'],
    vi: ['Tháo ốc vít', 'Chạm tháo ốc theo đúng thứ tự cho đến khi mọi tấm ván rơi xuống.'] } },
  { slug: 'color-sort-puzzle', t: {
    en: ['Color Sort Puzzle', 'Pour the colors so each bottle holds only one color.'],
    ja: ['色分けパズル', '色を注ぎ分けて、ひとつのびんを同じ色でそろえよう。'],
    es: ['Ordenar colores', 'Vierte los colores hasta que cada botella tenga un solo color.'],
    zh: ['颜色分类', '倒来倒去，让每个瓶子里只剩一种颜色。'],
    vi: ['Xếp màu', 'Rót màu sao cho mỗi chai chỉ còn một màu.'] } },
  { slug: 'bbang-parking', t: {
    en: ['Parking Escape', 'Slide the cars out of the way and get the yellow car to the exit.'],
    ja: ['駐車場脱出', '車を前後に動かして、黄色い車を出口へ出そう。'],
    es: ['Escapa del aparcamiento', 'Mueve los coches y saca el coche amarillo por la salida.'],
    zh: ['停车场逃脱', '前后挪动挡路的车，把黄色小车开出出口。'],
    vi: ['Thoát bãi đỗ xe', 'Đẩy các xe chắn đường để đưa xe vàng ra lối thoát.'] } },
  { slug: 'color-bus-passenger', t: {
    en: ['Color Bus', 'Send out the buses so every passenger rides a bus of their color.'],
    ja: ['カラーバス', 'バスを出発させて、乗客を同じ色のバスに乗せよう。'],
    es: ['Autobús de colores', 'Saca los autobuses para que cada pasajero suba al de su color.'],
    zh: ['颜色公交车', '派出公交车，让每位乘客坐上同色的车。'],
    vi: ['Xe buýt màu', 'Cho xe buýt chạy để mỗi hành khách lên đúng xe cùng màu.'] } },
  { slug: 'room-tidy-puzzle', t: {
    en: ['Room Tidy Puzzle', 'Put things of the same kind together to clean up a messy room.'],
    ja: ['お片づけパズル', '同じ種類の物をまとめて、散らかった部屋を片づけよう。'],
    es: ['Ordena la habitación', 'Junta los objetos del mismo tipo para ordenar un cuarto desordenado.'],
    zh: ['整理房间', '把同类物品放在一起，收拾乱糟糟的房间。'],
    vi: ['Dọn phòng', 'Gom đồ cùng loại lại với nhau để dọn căn phòng bừa bộn.'] } },
  { slug: 'pulgi-puzzle', t: {
    en: ['Untangle Puzzle', 'Turn each ring until its gap faces the ball, then pull it free.'],
    ja: ['ほどきパズル', 'リングを回してすき間を玉に向け、ひとつずつ外そう。'],
    es: ['Puzle de desenredar', 'Gira cada anillo hasta que la abertura mire a la bola y sácalo.'],
    zh: ['解环谜题', '转动圆环让缺口对准小球，再把它取下来。'],
    vi: ['Giải vòng', 'Xoay vòng cho khe hở hướng về quả bóng rồi kéo nó ra.'] } },
  { slug: 'papersky', t: {
    en: ['Paper Sky', 'One-tap puzzle: fly the paper planes and clear the board.'],
    ja: ['紙の空', 'ワンタップパズル。紙飛行機を飛ばして盤面を空にしよう。'],
    es: ['Cielo de papel', 'Puzle de un toque: lanza los aviones de papel y vacía el tablero.'],
    zh: ['纸飞机天空', '一点即玩：放飞纸飞机，清空棋盘。'],
    vi: ['Bầu trời giấy', 'Giải đố một chạm: phóng máy bay giấy để dọn sạch bàn.'] } },
  { slug: 'maze-escape', t: {
    en: ['Maze Escape', 'Swipe or use the arrow keys to run through the vine maze and find the glowing door.'],
    ja: ['迷路脱出', 'スワイプや矢印キーでつる草の迷路を走り、光る扉を見つけよう。'],
    es: ['Escapa del laberinto', 'Desliza o usa las flechas para cruzar el laberinto y encontrar la puerta brillante.'],
    zh: ['迷宫逃脱', '滑动或用方向键穿过藤蔓迷宫，找到发光的门。'],
    vi: ['Thoát mê cung', 'Vuốt hoặc dùng phím mũi tên chạy qua mê cung dây leo, tìm cánh cửa phát sáng.'] } },
  { slug: 'water-bottle-flip', t: {
    en: ['Water Bottle Flip', 'Swipe to toss the bottle and land it standing up.'],
    ja: ['ペットボトルフリップ', 'スワイプでボトルを投げて、立たせて着地させよう。'],
    es: ['Voltea la botella', 'Desliza para lanzar la botella y hacer que caiga de pie.'],
    zh: ['翻水瓶', '滑动扔出水瓶，让它稳稳立住。'],
    vi: ['Lật chai nước', 'Vuốt để ném chai và làm nó đứng thẳng khi rơi xuống.'] } },
  { slug: 'kongkong', t: {
    en: ['Kongkong Volleyball', 'Volleyball with just three keys — play against the computer or a friend.'],
    ja: ['コンコンバレー', 'キー3つで遊べるバレーボール。コンピューターや友だちと対戦。'],
    es: ['Voleibol Kongkong', 'Voleibol con solo tres teclas: juega contra la computadora o un amigo.'],
    zh: ['咚咚排球', '只用三个键的排球，和电脑或朋友对战。'],
    vi: ['Bóng chuyền Kongkong', 'Bóng chuyền chỉ với ba phím — đấu với máy hoặc bạn bè.'] } },
  { slug: 'bansang-baduk', t: {
    en: ['Starry Go (Baduk)', 'Learn Go step by step: be the first to capture three stones.'],
    ja: ['星の囲碁', '一歩ずつ囲碁を覚えよう。先に石を3つ取ったら勝ち。'],
    es: ['Go estrellado (Baduk)', 'Aprende Go paso a paso: gana quien capture primero tres piedras.'],
    zh: ['星星围棋', '一步步学围棋：先吃掉三颗子就赢。'],
    vi: ['Cờ vây ngôi sao', 'Học cờ vây từng bước: ai bắt được ba quân trước sẽ thắng.'] } },
  { slug: 'bansang-alkkagi', t: {
    en: ['Stone Flick (Alkkagi)', 'Pull back and flick your stones to knock all of the other stones off the board.'],
    ja: ['石はじき(アルカギ)', '石を引いてはじき、相手の石を盤の外へ全部落とそう。'],
    es: ['Tira piedras (Alkkagi)', 'Tira hacia atrás y lanza tus piedras para sacar del tablero todas las del rival.'],
    zh: ['弹棋子', '拉开再弹出你的棋子，把对方的棋子全部撞出棋盘。'],
    vi: ['Búng cờ (Alkkagi)', 'Kéo rồi búng quân cờ để đẩy hết quân đối thủ ra khỏi bàn.'] } },
]

export interface GlobalCard {
  slug: string
  name: string
  line: string
  thumb: string
  url: string
}

export function globalCards(lang: GlobalLang): GlobalCard[] {
  return GLOBAL_GAMES.map(({ slug, t }) => {
    const site = learningSites.find((s) => s.slug === slug)
    if (!site?.url) throw new Error(`global: ${slug} 이 선행쌤 목록에 없거나 링크가 없다`)
    return { slug, name: t[lang][0], line: t[lang][1], thumb: site.thumb || site.image, url: site.url }
  })
}

/** 모든 언어판 + 한국어(/) 서로 가리키기 — hreflang */
export function languageAlternates(): Record<string, string> {
  const out: Record<string, string> = { ko: '/' }
  for (const l of GLOBAL_LANGS) out[HREFLANG[l]] = `/${l}/`
  out['x-default'] = '/en/'
  return out
}
