export type Word = {
  en: string;
  zh: string;
  unit: number;
  lookup?: string;
};

export const unitMeta = [
  { no: 1, title: "新邻居与新朋友", question: "Why do people move to new places?", color: "#ff6b5f", icon: "🏠" },
  { no: 2, title: "艺术与表达", question: "Why do we make art?", color: "#ffb020", icon: "🎨" },
  { no: 3, title: "安全与急救", question: "How should we protect ourselves?", color: "#32a1e8", icon: "🪖" },
  { no: 4, title: "力与运动", question: "What makes things move?", color: "#44b96b", icon: "🛹" },
  { no: 5, title: "发明与机械", question: "How do inventions change our lives?", color: "#7b6ee8", icon: "⚙️" },
  { no: 6, title: "城市与出行", question: "What is a city?", color: "#12a995", icon: "🏙️" },
];

const rows: Record<number, [string, string, string?][]> = {
  1: [
    ["meet the neighbours", "结识朋友"], ["make new friends", "交新朋友"], ["go ice skating", "去滑冰"],
    ["throw snowballs", "推雪球"], ["ago", "以前"], ["postcard", "明信片"], ["lonely", "孤独的"],
    ["miss", "想念"], ["PS", "附言"], ["homeless", "无家可归的"], ["ski", "滑雪"],
    ["raise money", "募捐钱"], ["I’m so excited!", "我太激动了！"],
  ],
  2: [
    ["ink painting", "水墨画"], ["oil painting", "油画"], ["artist", "美术家"], ["paintbrush", "画笔"],
    ["powerful", "有力量的"], ["express", "表达"], ["painter", "画家"], ["own", "自己的"],
    ["anyone", "任何人"], ["share", "分享"], ["touch people’s hearts", "打动某人的心", "touch one’s heart"],
    ["show one’s feelings", "表现某人的情感"], ["be famous for", "因……而出名"],
  ],
  3: [
    ["protect", "保护"], ["warm up", "热身"], ["get hurt", "受伤"], ["call for help", "呼叫救援"],
    ["break", "（使）破、裂、碎"], ["arm", "手臂"], ["skatepark", "滑板运动场"], ["luckily", "幸好"],
    ["helmet", "头盔"], ["pad", "防护垫"], ["call an ambulance", "叫救护车"],
    ["check one’s injuries", "检查受伤情况", "check injuries"], ["emergency worker", "应急工作人员"],
    ["X-ray", "X 光检查"], ["choose", "选择"], ["lost", "迷路的"],
  ],
  4: [
    ["push", "推"], ["pull", "拉"], ["heavy", "重的"], ["light", "轻的"], ["easy", "容易的"],
    ["difficult", "难的"], ["win", "获胜"], ["force", "力"], ["movement", "移动"], ["towards", "向；朝"],
    ["cause", "起因；引起"], ["speed", "速度"], ["tortoise", "陆龟；龟"], ["yourself", "你自己"],
  ],
  5: [
    ["invention", "发明"], ["slide", "滑梯"], ["seesaw", "跷跷板"], ["watch", "手表"], ["lever", "杠杆"],
    ["wheel", "轮子"], ["simple", "简单的"], ["machine", "机器"], ["basic", "基本的；基础的"], ["everyday", "每天的"],
    ["playground", "游乐场"], ["point", "尖端；点"], ["truck", "卡车"], ["inside", "在……里"], ["tiny", "极小的"],
    ["ramp", "斜坡；坡道"], ["wheelchair", "轮椅"], ["hill", "山丘；小山"], ["nature", "自然界；大自然"],
    ["board", "木板"], ["push down", "向下按压"],
  ],
  6: [
    ["shopping centre", "购物中心"], ["art gallery", "美术馆"], ["amusement park", "游乐园"],
    ["historic building", "历史建筑"], ["modern building", "现代建筑"], ["snapshot", "快照；简介"],
    ["nobody", "无人"], ["bored", "厌倦的"], ["emperor", "皇帝"], ["once", "曾经"], ["opera", "歌剧"],
    ["sell", "出售"], ["a mix of…", "……的混合"], ["thousands of", "成千上万的"],
    ["take a trip", "去旅行"], ["a drop of", "一滴"],
  ],
};

export const words: Word[] = Object.entries(rows).flatMap(([unit, items]) =>
  items.map(([en, zh, lookup]) => ({ en, zh, unit: Number(unit), lookup })),
);

