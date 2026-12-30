// 範例位置（台北信義區市政府附近）
const DEFAULT_DEMO_COORDS = {
  lat: 25.0408,
  lng: 121.5679,
  label: "台北市信義區（範例位置）",
};

// 模擬餐廳資料：使用 offsetMeters (north, east) 相對於使用者目前定位動態計算座標，
// 確保無論在哪裡開啟 GPS 定位，都能即時看到 200-500 公尺內的美食資料，
// 同時內含幾筆刻意不符合條件的資料（如距離 < 200m、評論 < 150、近半年 < 4.0）以驗證篩選器。
const MOCK_RESTAURANTS_TEMPLATE = [
  {
    id: "r1",
    name: "麵屋一燈・信義湯頭專門店",
    category: "日式料理",
    photos: [
      "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1557872943-16a5ac26437e?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.5,
    reviewCount: 842,
    recent6MonthsRating: 4.4,
    offsetNorthM: 210,
    offsetEastM: 120, // 約 242m
    address: "松高路 19 巷 8 號 1 樓",
    hours: { open: 11, close: 21, text: "週一至週日 11:00–21:30" },
    avgPrice: 310,
    priceRange: "NT$260–380",
    menu: [
      { section: "招牌拉麵", name: "濃厚魚介沾麵", desc: "慢火熬煮雞白湯與鰹魚高湯，附舒肥雞叉燒", price: 320 },
      { section: "招牌拉麵", name: "干貝雞湯鹽味拉麵", desc: "清爽甘甜湯頭搭配炙燒豬五花", price: 290 },
      { section: "招牌拉麵", name: "黑蒜油豚骨拉麵", desc: "香濃黑蒜油與溏心蛋", price: 280 },
      { section: "單點小菜", name: "日式唐揚炸雞（4塊）", desc: "現炸多汁附塔塔醬", price: 130 },
      { section: "單點小菜", name: "胡麻菠菜", desc: "清爽開胃", price: 70 },
    ],
  },
  {
    id: "r2",
    name: "老巷口炭烤滷肉飯",
    category: "台式小吃",
    photos: [
      "https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.3,
    reviewCount: 516,
    recent6MonthsRating: 4.2,
    offsetNorthM: -260,
    offsetEastM: 140, // 約 295m
    address: "永吉路 30 巷 102 號",
    hours: { open: 10, close: 20, text: "週二至週日 10:30–20:30（週一公休）" },
    avgPrice: 115,
    priceRange: "NT$65–135",
    menu: [
      { section: "飯麵主食", name: "招牌手切滷肉飯（大）", desc: "肥瘦相間、入口即化，附醃蘿蔔", price: 65 },
      { section: "飯麵主食", name: "炭烤排骨飯", desc: "古早味秘製醬汁炭烤厚切排骨", price: 135 },
      { section: "湯品", name: "蛤蜊排骨燉湯", desc: "每日限量慢燉 4 小時", price: 95 },
      { section: "小菜", name: "滷白菜拼油豆腐", desc: "古早味必點小菜", price: 60 },
    ],
  },
  {
    id: "r3",
    name: "Osteria Solare 義式手工麵館",
    category: "義式/西餐",
    photos: [
      "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.6,
    reviewCount: 389,
    recent6MonthsRating: 4.7,
    offsetNorthM: 310,
    offsetEastM: -220, // 約 380m
    address: "忠孝東路五段 71 巷 24 號",
    hours: { open: 11, close: 22, text: "週一至週日 11:30–14:30、17:30–22:00" },
    avgPrice: 420,
    priceRange: "NT$350–650",
    menu: [
      { section: "手工義大利麵", name: "黑松露野菇寬扁麵", desc: "義大利進口黑松露醬與現刨帕瑪森", price: 380 },
      { section: "手工義大利麵", name: "明太子干貝奶油細扁麵", desc: "北海道生食級干貝與博多明太子", price: 420 },
      { section: "前菜與沙拉", name: "布拉塔起司番茄沙拉", desc: "手工布拉塔起司佐巴薩米克醋", price: 290 },
      { section: "甜點", name: "經典提拉米蘇", desc: "馬斯卡彭起司與濃縮咖啡酒香", price: 160 },
    ],
  },
  {
    id: "r4",
    name: "湯頭本舖・個人石頭火鍋",
    category: "火鍋/燒肉",
    photos: [
      "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.4,
    reviewCount: 623,
    recent6MonthsRating: 4.3,
    offsetNorthM: -180,
    offsetEastM: -390, // 約 430m
    address: "松仁路 95 巷 16 號",
    hours: { open: 11, close: 23, text: "週一至週日 11:30–23:30" },
    avgPrice: 380,
    priceRange: "NT$340–580",
    menu: [
      { section: "個人鍋物（含菜盤與副餐）", name: "爆炒洋蔥雪花牛鍋", desc: "現炒麻油洋蔥與美國 Prime 雪花牛", price: 360 },
      { section: "個人鍋物（含菜盤與副餐）", name: "剝皮辣椒雞腿鍋", desc: "花蓮剝皮辣椒微辣回甘", price: 350 },
      { section: "個人鍋物（含菜盤與副餐）", name: "海陸雙拼饗宴鍋", desc: "鮮蝦、蛤蜊、鯛魚片與梅花豬", price: 480 },
      { section: "單點加購", name: "手工花枝漿", desc: "吃得到整塊花枝丁", price: 110 },
    ],
  },
  {
    id: "r5",
    name: "晨光烘焙・早午餐咖啡館",
    category: "早午餐/咖啡",
    photos: [
      "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.5,
    reviewCount: 274,
    recent6MonthsRating: 4.5,
    offsetNorthM: 220,
    offsetEastM: 260, // 約 341m
    address: "基隆路一段 147 巷 12 號",
    hours: { open: 8, close: 17, text: "週一至週日 08:00–17:30" },
    avgPrice: 280,
    priceRange: "NT$220–380",
    menu: [
      { section: "早午餐盤", name: "煙燻鮭魚酪梨酸種吐司", desc: "附水波蛋、季節沙拉與蜂蜜優格", price: 310 },
      { section: "早午餐盤", name: "經典松露炒蛋法式吐司", desc: "布里歐厚片搭配楓糖與培根", price: 280 },
      { section: "精品咖啡", name: "淺焙衣索比亞手沖", desc: "柑橘與白花香氣", price: 150 },
      { section: "精品咖啡", name: "黑糖肉桂燕麥拿鐵", desc: "使用 Oatly 燕麥奶", price: 165 },
    ],
  },
  {
    id: "r6",
    name: "暹羅小館・泰式家常料理",
    category: "泰式/異國",
    photos: [
      "https://images.unsplash.com/photo-1559314809-0d155014e29e?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.2,
    reviewCount: 312,
    recent6MonthsRating: 4.1,
    offsetNorthM: 420,
    offsetEastM: 180, // 約 457m
    address: "虎林街 132 巷 5 號",
    hours: { open: 11, close: 21, text: "週一至週日 11:30–14:30、17:00–21:00" },
    avgPrice: 210,
    priceRange: "NT$180–350",
    menu: [
      { section: "人氣主餐", name: "打拋豬肉飯（附半熟炸蛋）", desc: "泰國打拋葉大火快炒，微辣下飯", price: 185 },
      { section: "人氣主餐", name: "綠咖哩椰汁雞肉飯", desc: "手工綠咖哩醬與嫩雞腿肉", price: 210 },
      { section: "單點必吃", name: "月亮蝦餅（厚切）", desc: "100% 純蝦漿現炸附梅子醬", price: 260 },
      { section: "飲品", name: "手標泰式奶茶", desc: "道地煉乳比例", price: 85 },
    ],
  },
  {
    id: "r7",
    name: "山茶花手作千層與茶屋",
    category: "甜點/飲料",
    photos: [
      "https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.7,
    reviewCount: 198,
    recent6MonthsRating: 4.6,
    offsetNorthM: -310,
    offsetEastM: 210, // 約 374m
    address: "松菸文創巷弄 3 弄 9 號",
    hours: { open: 12, close: 20, text: "週三至週日 12:00–20:30" },
    avgPrice: 220,
    priceRange: "NT$160–300",
    menu: [
      { section: "手作千層蛋糕", name: "小山園抹茶千層", desc: "24 層法式薄餅與濃郁若竹抹茶鮮奶油", price: 195 },
      { section: "手作千層蛋糕", name: "大甲芋泥布丁千層", desc: "綿密芋泥夾層與手工焦糖布丁", price: 185 },
      { section: "現萃茶飲", name: "阿里山金萱冷泡茶", desc: "淡雅奶香回甘", price: 120 },
    ],
  },
  {
    id: "r8",
    name: "炭火職人・串燒居酒屋",
    category: "日式料理",
    photos: [
      "https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.4,
    reviewCount: 445,
    recent6MonthsRating: 4.3,
    offsetNorthM: 150,
    offsetEastM: -440, // 約 465m
    address: "逸仙路 42 巷 11 號",
    hours: { open: 17, close: 24, text: "週一至週日 17:30–00:30" },
    avgPrice: 520,
    priceRange: "NT$450–800",
    menu: [
      { section: "備長炭串燒", name: "鹽烤雞腿蔥串（2串）", desc: "外酥內嫩鎖住肉汁", price: 140 },
      { section: "備長炭串燒", name: "明太子山藥", desc: "爽脆日本山藥佐炙燒明太子醬", price: 160 },
      { section: "主食", name: "炙燒鮭魚茶泡飯", desc: "柴魚昆布高湯暖胃收尾", price: 180 },
    ],
  },
  // 以下 3 筆為平價高分美食，涵蓋 100 元內、121–150 元、151–180 元區間
  {
    id: "r12",
    name: "阿婆手工水餃與酸辣湯",
    category: "台式小吃",
    photos: [
      "https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.4,
    reviewCount: 412,
    recent6MonthsRating: 4.3,
    offsetNorthM: 230,
    offsetEastM: -90, // 約 247m
    address: "永吉路 30 巷 68 號",
    hours: { open: 11, close: 20, text: "週一至週六 11:00–20:00" },
    avgPrice: 90,
    priceRange: "NT$65–100",
    menu: [
      { section: "手工水餃", name: "高麗菜鮮肉水餃（10顆）", desc: "每日現包，皮薄餡多", price: 70 },
      { section: "手工水餃", name: "韭菜鮮蝦水餃（10顆）", desc: "整隻鮮蝦仁入餡", price: 95 },
      { section: "湯品", name: "古早味酸辣湯", desc: "料多實在微酸開胃", price: 40 },
    ],
  },
  {
    id: "r13",
    name: "職人手作・日式熟成咖哩飯",
    category: "日式料理",
    photos: [
      "https://images.unsplash.com/photo-1574484284002-952d92456975?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.3,
    reviewCount: 286,
    recent6MonthsRating: 4.2,
    offsetNorthM: -210,
    offsetEastM: 250, // 約 326m
    address: "松隆路 45 巷 14 號",
    hours: { open: 11, close: 20, text: "週一至週日 11:30–20:30" },
    avgPrice: 140,
    priceRange: "NT$125–150",
    menu: [
      { section: "熟成咖哩", name: "滑蛋嫩雞咖哩飯", desc: "24 小時熟成香料咖哩醬", price: 135 },
      { section: "熟成咖哩", name: "酥炸豬排咖哩飯", desc: "厚切里肌豬排現炸", price: 150 },
      { section: "加點", name: "味噌湯", desc: "豆腐海帶芽", price: 30 },
    ],
  },
  {
    id: "r14",
    name: "川味紅燒牛肉麵小館",
    category: "台式小吃",
    photos: [
      "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.5,
    reviewCount: 530,
    recent6MonthsRating: 4.4,
    offsetNorthM: 340,
    offsetEastM: 110, // 約 357m
    address: "忠孝東路五段 135 巷 9 號",
    hours: { open: 11, close: 21, text: "週二至週日 11:00–21:00" },
    avgPrice: 165,
    priceRange: "NT$150–180",
    menu: [
      { section: "招牌麵食", name: "紅燒半筋半肉麵", desc: "牛骨慢熬微辣濃郁湯頭", price: 175 },
      { section: "招牌麵食", name: "清燉牛肉麵", desc: "甘甜清爽附酸菜", price: 160 },
      { section: "滷味小菜", name: "招牌花干與海帶", desc: "淋上秘製辣油", price: 50 },
    ],
  },
  {
    id: "r15",
    name: "轉角手作飯糰與豆漿",
    category: "早午餐/咖啡",
    photos: [
      "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.4,
    reviewCount: 245,
    recent6MonthsRating: 4.3,
    offsetNorthM: 120,
    offsetEastM: -80, // 約 144m
    address: "松高路 11 號 1 樓",
    hours: { open: 7, close: 15, text: "週一至週日 07:00–15:00" },
    avgPrice: 95,
    priceRange: "NT$65–120",
    menu: [
      { section: "手作飯糰", name: "炙燒鮭魚溏心蛋飯糰", desc: "越光米現捏附海苔", price: 85 },
      { section: "飲品", name: "非基改微糖豆漿", desc: "每日現磨", price: 35 },
    ],
  },
  // 以下 3 筆為刻意不符合預設條件的資料，讓使用者放寬條件時可驗證篩選器功能
  {
    id: "r9",
    name: "巷口超近乾麵（距離僅 95m）",
    category: "台式小吃",
    photos: [
      "https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.3,
    reviewCount: 210,
    recent6MonthsRating: 4.2,
    offsetNorthM: 70,
    offsetEastM: 65, // 約 95m（小於 200m）
    address: "松高路 3 號",
    hours: { open: 11, close: 20, text: "週一至週六 11:00–20:00" },
    avgPrice: 85,
    priceRange: "NT$65–110",
    menu: [
      { section: "麵食", name: "招牌麻醬乾麵", desc: "濃郁芝麻醬", price: 65 },
      { section: "湯品", name: "貢丸蛋花湯", desc: "新竹貢丸", price: 45 },
    ],
  },
  {
    id: "r10",
    name: "新開幕韓式炸雞（評論數僅 88 則）",
    category: "泰式/異國",
    photos: [
      "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.6,
    reviewCount: 88, // 小於 150 則
    recent6MonthsRating: 4.6,
    offsetNorthM: 250,
    offsetEastM: -150, // 約 291m
    address: "永吉路 120 巷 18 號",
    hours: { open: 12, close: 22, text: "週一至週日 12:00–22:00" },
    avgPrice: 280,
    priceRange: "NT$250–450",
    menu: [
      { section: "炸雞", name: "洋釀去骨炸雞（半半）", desc: "甜辣與蜂蜜蒜味雙拼", price: 320 },
    ],
  },
  {
    id: "r11",
    name: "老字號牛排館（近半年評分滑落至 3.7）",
    category: "義式/西餐",
    photos: [
      "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80",
    ],
    rating: 4.2,
    reviewCount: 520,
    recent6MonthsRating: 3.7, // 小於 4.0
    offsetNorthM: -320,
    offsetEastM: -180, // 約 367m
    address: "忠孝東路五段 236 巷 4 號",
    hours: { open: 11, close: 21, text: "週一至週日 11:30–21:30" },
    avgPrice: 680,
    priceRange: "NT$480–880",
    menu: [
      { section: "排餐", name: "炭烤肋眼牛排 10oz", desc: "附濃湯、麵包與飲料", price: 680 },
    ],
  },
];
