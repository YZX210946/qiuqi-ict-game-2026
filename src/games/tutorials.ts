export type TutorialDemo =
  | 'color-trap'
  | 'slide-move'
  | 'schulte-order'
  | 'schulte-zoom'
  | 'sudoku-fill'
  | 'nonogram-clue'
  | 'nonogram-tools'
  | 'nonogram-feedback'
  | 'nonogram-undo'
  | 'nonogram-submit'
  | 'mole-combo'
  | 'ball-track'
  | 'key-route'
  | 'value-route'
  | 'spec-lock';

export interface TutorialPage {
  title: string;
  body: string;
  /** 每个游戏至少配一张图形演示，帮助快速理解。 */
  demo?: TutorialDemo;
}

/** 每个小游戏首次进入时展示的新手引导。 */
export const GAME_TUTORIALS: Record<string, TutorialPage[]> = {
  'color-match': [
    {
      title: '看文字描述，不看文字颜色',
      body: '上方文字会说出一个颜色名，但文字本身会被涂成另一种颜色。你要点的是文字所描述的颜色，比如文字写着「红」、却显示成蓝色时，仍然选红色按钮。',
      demo: 'color-trap',
    },
    {
      title: '每题 2 秒，可以一直挑战',
      body: '普通模式题目没有上限，连续答对越多，最佳题数越高；点错颜色或 2 秒内没有作答，本轮就结束。随机关卡中需要连续答对 10 题才能通过这一关。',
    },
  ],
  'sliding-puzzle': [
    {
      title: '把空格旁的方块滑进去',
      body: '点击与空格上下左右相邻的方块，它就会滑进空格。目标是把所有数字或图片按顺序拼回完整画面。',
      demo: 'slide-move',
    },
    {
      title: '数字或图片，开始后锁定规格',
      body: '数字模式只有数字；图片模式可以从相册上传照片，开赛前可以预览完整图片或显示数字辅助。开始移动第一块后，规模、模式和图片都不再调整；需要重选时先放弃或完成本局后点「再来一局」。',
    },
  ],
  schulte: [
    {
      title: '从 1 开始按顺序点到最后',
      body: '计时从第一次点击开始，按 1、2、3……的顺序依次点完。点错只记录一次错误，不会中断本局。',
      demo: 'schulte-order',
    },
    {
      title: '轮廓和数量',
      body: '开始前可以选择方格、圆形、星形或螺旋轮廓，数字数量可选 25 / 36 / 49 / 64。第一次点数字后规格锁定，结算时点「再来一局」才能重新选择。',
    },
    {
      title: '数字太小可以放大',
      body: '如果觉得方格里的数字偏小，可以在手机或浏览器上用双指捏合放大页面；放大后拖动查看，计时不会因此重置。',
      demo: 'schulte-zoom',
    },
  ],
  sudoku: [
    {
      title: '只考虑行与列',
      body: '每行、每列都要填入 1–N 各一次，不划分宫格。深色数字是题目，紫色是你填写的数字；出现重复时相关格子会即时标红。',
      demo: 'sudoku-fill',
    },
    {
      title: '填数、取消与看答案',
      body: '先点空格，再点下方数字填入；再点一下已填的数字即可取消。完成后会先保留你的答案，点「查看结算」才展示正确答案和成绩；放弃后也能在原棋盘上切换查看正确答案与自己的答案。',
    },
  ],
  'nonogram': [
    {
      title: '数字是连续黑格',
      body: '行/列的数字表示连续涂黑几格：3 是连续 3 格，1 1 是两段各 1 格。默认 6×6，可用滑杆改到 6–10。',
      demo: 'nonogram-clue',
    },
    {
      title: '整笔拖动，单击覆盖',
      body: '从空白格拖动会整笔添加；从同种标记拖动会整笔清除；从异种标记开始不覆盖。单击可双向覆盖，同种再点清除；撤销可回退整笔。',
      demo: 'nonogram-tools',
    },
    {
      title: '提交才校验，共 3 次',
      body: '填写时不提示对错。点「提交答案」后才校验，错误时冲突行列标红，修改后红标清除；3 次都错则失败并显示答案。右上角可放弃。',
      demo: 'nonogram-submit',
    },
  ],
  'whack-a-mole': [
    {
      title: '30 秒抓地鼠',
      body: '九个洞，点中弹出的地鼠就得 1 分；地鼠会越来越快，同时最多出现两只。连续抓到会累积连击，点空会清零。',
      demo: 'mole-combo',
    },
    {
      title: '慢地鼠与随机关卡',
      body: '每局会混入几只停留更久的慢地鼠，抓住它们能轻松一些。普通模式结算最佳分数；随机关卡只要在 30 秒内至少抓到 1 只就算通过。',
    },
  ],
  'attention-ball': [
    {
      title: '先记住颜色不同的 A',
      body: '初始 10 颗小球里只有一颗颜色不同，并标着 A。开始前先记住它的位置；A 永远位于最上层，不会被其他球遮挡。',
      demo: 'ball-track',
    },
    {
      title: '越来越多、越变越快的小球',
      body: '开始后每 1.2 秒在空白处增加一颗，直到你选择的上限 10–24 颗。每 650ms 只会改变颜色或大小中的一项，方向持续随机变化。20 秒后画面停住，点出最初的 A。随机关卡最多数量由系统随机，不能自选。',
    },
  ],
  'key-path': [
    {
      title: '先记住 5 秒',
      body: '开始后有 5 秒展示所有钥匙和炸弹；随后钥匙隐藏，只留下炸弹、起点和终点。钥匙和炸弹会交错分散，尽量记下它们的位置。',
      demo: 'key-route',
    },
    {
      title: '连一条安全路径',
      body: '从起点按住沿上下左右相邻格滑动，也可逐格点击；经过全部钥匙后到达终点。不能重复经过格子，踩到炸弹或钥匙没集齐就到达终点都会失败。结算会标出全部钥匙位置；右上角可以放弃本局。',
    },
  ],
  'value-path': [
    {
      title: '每格一个运算符',
      body: '4×4 / 5×5 每局都会重新随机起点、终点、运算符和数字，所以每次开局都不一样。起点收益为 0，终点负责结算；中间每个格子带一个 +、−、× 或 ÷ 运算符和数字。路径每经过一格，就对当前收益执行该格运算，除法结果保留两位小数。',
      demo: 'value-route',
    },
    {
      title: '收益达到 75% 就通关',
      body: '收益达到本关最优收益的 75% 即算通关，但结算仍会默认用金色格和方向箭头显示最优路径；可以切换回自己的绿色路径对比。未达到 75% 时同样会展示最优路径。右上角可以放弃本局。',
    },
  ],
};

const COMMON_PAGE: TutorialPage = {
  title: '开始后：锁定与放弃',
  body: '开始作答后题目规格锁定。除颜色反应和打地鼠外，右上角会出现「放弃」；普通模式放弃后可看本局结果或答案，点「再来一局」重新选规格；随机关卡放弃后只保留「下一关 / 结束」。',
  demo: 'spec-lock',
};

const NO_COMMON_GUIDE = new Set(['color-match', 'whack-a-mole', 'nonogram']);

export function getTutorial(gameId: string): TutorialPage[] {
  const pages = GAME_TUTORIALS[gameId] ?? [
    {
      title: '准备开始',
      body: '按页面提示操作即可；开始作答后题目规格会锁定。',
    },
  ];
  if (NO_COMMON_GUIDE.has(gameId)) return pages;
  return [...pages, COMMON_PAGE];
}
