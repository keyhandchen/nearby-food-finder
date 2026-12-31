(() => {
  const STORAGE_KEY_API = "nearby_food_finder_api_config";

  const state = {
    userCoords: null, // { lat, lng, accuracy?, label? }
    restaurants: [],
    selectedCategory: "全部",
    filters: {
      minRating: 4.1,
      minReviews: 150,
      minRecentRating: 4.0,
      distanceRange: "200-500",
      priceRange: "all",
      onlyOpen: false,
      sortBy: "distance",
      keyword: "",
    },
    apiConfig: loadApiConfig(),
  };

  // DOM 元素
  const els = {
    dataSourceBadge: document.getElementById("dataSourceBadge"),
    openApiModalBtn: document.getElementById("openApiModalBtn"),
    locationDot: document.getElementById("locationDot"),
    locationTitle: document.getElementById("locationTitle"),
    locationDesc: document.getElementById("locationDesc"),
    locateBtn: document.getElementById("locateBtn"),
    demoLocationBtn: document.getElementById("demoLocationBtn"),
    onlyOpenCheckbox: document.getElementById("onlyOpenCheckbox"),
    resetFiltersBtn: document.getElementById("resetFiltersBtn"),
    minRatingSelect: document.getElementById("minRatingSelect"),
    minReviewsSelect: document.getElementById("minReviewsSelect"),
    minRecentRatingSelect: document.getElementById("minRecentRatingSelect"),
    distanceRangeSelect: document.getElementById("distanceRangeSelect"),
    priceRangeSelect: document.getElementById("priceRangeSelect"),
    sortBySelect: document.getElementById("sortBySelect"),
    keywordInput: document.getElementById("keywordInput"),
    categoryChips: document.getElementById("categoryChips"),
    resultsSummary: document.getElementById("resultsSummary"),
    restaurantList: document.getElementById("restaurantList"),
    // 菜單 Modal
    menuModal: document.getElementById("menuModal"),
    menuModalCategory: document.getElementById("menuModalCategory"),
    menuModalTitle: document.getElementById("menuModalTitle"),
    menuModalMeta: document.getElementById("menuModalMeta"),
    menuModalBody: document.getElementById("menuModalBody"),
    menuModalMapLink: document.getElementById("menuModalMapLink"),
    closeMenuModalBtn: document.getElementById("closeMenuModalBtn"),
    closeMenuModalFooterBtn: document.getElementById("closeMenuModalFooterBtn"),
    // API Modal
    apiModal: document.getElementById("apiModal"),
    apiSettingsForm: document.getElementById("apiSettingsForm"),
    dataSourceSelect: document.getElementById("dataSourceSelect"),
    apiKeyInput: document.getElementById("apiKeyInput"),
    clearApiKeyBtn: document.getElementById("clearApiKeyBtn"),
    closeApiModalBtn: document.getElementById("closeApiModalBtn"),
  };

  function loadApiConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_API);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { mode: "osm", apiKey: "" };
  }

  function saveApiConfig(config) {
    state.apiConfig = config;
    try {
      localStorage.setItem(STORAGE_KEY_API, JSON.stringify(config));
    } catch (_) {}
    updateDataSourceBadge();
  }

  function updateDataSourceBadge() {
    const hasKey = Boolean(state.apiConfig.apiKey);
    if (state.apiConfig.mode === "osm") {
      els.dataSourceBadge.textContent = "免費即時地圖模式";
      els.dataSourceBadge.className = "badge badge-live";
    } else if (state.apiConfig.mode === "gemini" && hasKey) {
      els.dataSourceBadge.textContent = "Gemini API 模式";
      els.dataSourceBadge.className = "badge badge-live";
    } else if (state.apiConfig.mode === "google_places" && hasKey) {
      els.dataSourceBadge.textContent = "Google Places API 模式";
      els.dataSourceBadge.className = "badge badge-live";
    } else {
      els.dataSourceBadge.textContent = "模擬資料模式";
      els.dataSourceBadge.className = "badge badge-demo";
    }
  }

  // 計算兩點間 Haversine 距離（公尺）
  function haversineMeters(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  // 根據基準點與公尺偏移產生座標
  function offsetCoords(baseLat, baseLng, northM, eastM) {
    const lat = baseLat + northM / 111320;
    const lng = baseLng + eastM / (111320 * Math.cos((baseLat * Math.PI) / 180));
    return { lat, lng };
  }

  // 判斷目前是否營業中（模擬資料用）
  function isOpenNow(hours) {
    if (typeof hours?.isOpenNow === "boolean") return hours.isOpenNow;
    const nowHour = new Date().getHours();
    if (hours.close > 24) {
      return nowHour >= hours.open || nowHour < hours.close - 24;
    }
    return nowHour >= hours.open && nowHour < hours.close;
  }

  // 產生相對於使用者定位的模擬餐廳資料
  function buildMockRestaurants(coords) {
    return MOCK_RESTAURANTS_TEMPLATE.map((item) => {
      const pos = offsetCoords(coords.lat, coords.lng, item.offsetNorthM, item.offsetEastM);
      const distanceM = haversineMeters(coords.lat, coords.lng, pos.lat, pos.lng);
      return {
        ...item,
        lat: pos.lat,
        lng: pos.lng,
        distanceM,
        openNow: isOpenNow(item.hours),
        mapUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name} ${item.address}`)}`,
      };
    });
  }

  // 動態載入 Google Maps JavaScript API（瀏覽器端官方建議做法，支援 HTTP Referrer 限制）
  let loadedMapsApiKey = null;
  function loadGoogleMapsPlacesLib(apiKey) {
    if (window.google?.maps?.importLibrary && loadedMapsApiKey === apiKey) {
      return window.google.maps.importLibrary("places");
    }
    return new Promise((resolve, reject) => {
      const existing = document.getElementById("gmaps-js-sdk");
      if (existing) existing.remove();

      const script = document.createElement("script");
      script.id = "gmaps-js-sdk";
      script.async = true;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&language=zh-TW&v=weekly`;
      script.onload = async () => {
        try {
          loadedMapsApiKey = apiKey;
          const lib = await window.google.maps.importLibrary("places");
          resolve(lib);
        } catch (err) {
          reject(err);
        }
      };
      script.onerror = () => reject(new Error("無法載入 Google Maps JavaScript API，請確認 API Key 與網路狀態。"));
      document.head.appendChild(script);
    });
  }

  // Google Places API (New) via Maps JS SDK Nearby Search
  async function fetchGooglePlacesRestaurants(coords, apiKey) {
    if (!apiKey || !apiKey.startsWith("AIza")) {
      throw new Error("API Key 格式不正確（Google Maps API Key 應為 AIza 開頭）。");
    }

    const { Place, SearchNearbyRankPreference } = await loadGoogleMapsPlacesLib(apiKey);
    const [, maxDist] = state.filters.distanceRange.split("-").map(Number);
    const radius = Math.min(Math.max(maxDist || 500, 200), 1000);

    const request = {
      fields: [
        "id",
        "displayName",
        "formattedAddress",
        "location",
        "rating",
        "userRatingCount",
        "regularOpeningHours",
        "primaryTypeDisplayName",
        "priceLevel",
        "reviews",
        "photos",
        "googleMapsURI",
      ],
      locationRestriction: {
        center: { lat: coords.lat, lng: coords.lng },
        radius,
      },
      includedPrimaryTypes: ["restaurant", "cafe", "bakery"],
      maxResultCount: 20,
      rankPreference: SearchNearbyRankPreference.DISTANCE,
      language: "zh-TW",
    };

    const { places = [] } = await Place.searchNearby(request);
    const sixMonthsAgo = Date.now() - 180 * 24 * 60 * 60 * 1000;

    return places.map((p) => {
      const lat = typeof p.location?.lat === "function" ? p.location.lat() : coords.lat;
      const lng = typeof p.location?.lng === "function" ? p.location.lng() : coords.lng;
      const distanceM = haversineMeters(coords.lat, coords.lng, lat, lng);

      // 以 API 回傳的最新評論估算近半年平均評分
      const recentReviews = (p.reviews || []).filter((r) => {
        const ts = r.publishTime ? Date.parse(r.publishTime) : 0;
        return ts >= sixMonthsAgo && typeof r.rating === "number";
      });
      const recentAvg =
        recentReviews.length > 0
          ? Number(
              (
                recentReviews.reduce((sum, r) => sum + r.rating, 0) / recentReviews.length
              ).toFixed(1)
            )
          : p.rating ?? 0;

      const weekdayDesc = p.regularOpeningHours?.weekdayDescriptions?.[0] || "請查看 Google 地圖營業時間";

      // 透過 Maps JS SDK 取得店家 Google 地圖照片（最多 4 張）
      const photos = (p.photos || [])
        .slice(0, 4)
        .map((ph) => {
          try {
            return ph.getURI({ maxWidth: 800, maxHeight: 480 });
          } catch (_) {
            return null;
          }
        })
        .filter(Boolean);

      const priceLevelMap = {
        FREE: { avg: 0, label: "免費" },
        INEXPENSIVE: { avg: 120, label: "平價（約 NT$100–150）" },
        MODERATE: { avg: 250, label: "中等（約 NT$180–300）" },
        EXPENSIVE: { avg: 480, label: "中高價（約 NT$350–600）" },
        VERY_EXPENSIVE: { avg: 850, label: "高價（NT$600 以上）" },
        PRICE_LEVEL_FREE: { avg: 0, label: "免費" },
        PRICE_LEVEL_INEXPENSIVE: { avg: 120, label: "平價（約 NT$100–150）" },
        PRICE_LEVEL_MODERATE: { avg: 250, label: "中等（約 NT$180–300）" },
        PRICE_LEVEL_EXPENSIVE: { avg: 480, label: "中高價（約 NT$350–600）" },
        PRICE_LEVEL_VERY_EXPENSIVE: { avg: 850, label: "高價（NT$600 以上）" },
      };
      const priceInfo = priceLevelMap[p.priceLevel];

      return {
        id: p.id,
        name: p.displayName || "未命名餐廳",
        category: p.primaryTypeDisplayName || "餐廳",
        photos,
        photoSource: photos.length > 0 ? "Google 地圖照片" : null,
        rating: p.rating ?? 0,
        reviewCount: p.userRatingCount ?? 0,
        recent6MonthsRating: recentAvg,
        lat,
        lng,
        distanceM,
        address: p.formattedAddress || "地址未提供",
        hours: { text: weekdayDesc },
        openNow: true,
        avgPrice: priceInfo ? priceInfo.avg : null,
        priceRange: priceInfo ? priceInfo.label : "請見 Google 地圖菜單",
        menu: [
          {
            section: "菜單資訊",
            name: "Google Places API 未直接提供完整菜色與單價",
            desc: "請點擊下方「在 Google 地圖開啟導航」查看店家最新菜單照片與售價",
            price: null,
          },
        ],
        mapUrl: p.googleMapsURI || `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
      };
    });
  }

  // 使用 Gemini API（gemini-2.5-flash + Google Maps Grounding）搜尋附近真實美食
  async function fetchGeminiRestaurants(coords, apiKey) {
    const [minDist, maxDist] = state.filters.distanceRange.split("-").map(Number);
    const prompt = `你是一位台灣在地美食搜尋助手。請使用 Google 地圖查詢座標 (${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}) 附近 ${minDist || 50} 到 ${maxDist || 500} 公尺內的真實餐廳（盡量找評分 4.1 顆星以上、評論數 150 則以上的熱門店家，最多 10 間）。

請只回傳一個合法的 JSON 陣列（不要任何額外解說文字），每個元素格式如下：
[
  {
    "name": "真實店名",
    "category": "從以下選一：日式料理、台式小吃、義式/西餐、火鍋/燒肉、早午餐/咖啡、泰式/異國、甜點/飲料",
    "rating": 4.4,
    "reviewCount": 320,
    "recent6MonthsRating": 4.3,
    "lat": 25.041,
    "lng": 121.568,
    "address": "完整地址",
    "hoursText": "營業時間（例如 週一至週日 11:00–21:00）",
    "openNow": true,
    "avgPrice": 180,
    "priceRange": "NT$120–250",
    "menu": [
      { "section": "招牌餐點", "name": "菜名", "desc": "簡短介紹", "price": 150 }
    ]
  }
]`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        tools: [{ googleMaps: {} }],
        toolConfig: {
          retrievalConfig: {
            latLng: { latitude: coords.lat, longitude: coords.lng },
          },
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini API 錯誤 (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const candidate = data.candidates?.[0];
    const rawText = (candidate?.content?.parts || []).map((p) => p.text || "").join("\n");

    // 從回覆中擷取 JSON 陣列
    const jsonMatch = rawText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error("Gemini 回傳格式無法解析為餐廳清單，請再試一次。");
    }

    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error("Gemini 未在附近找到符合的餐廳資料。");
    }

    // 收集 groundingChunks 裡的真實 Google Maps 連結
    const groundingChunks = candidate?.groundingMetadata?.groundingChunks || [];
    const mapUriByTitle = new Map();
    for (const chunk of groundingChunks) {
      if (chunk.maps?.title && chunk.maps?.uri) {
        mapUriByTitle.set(chunk.maps.title.toLowerCase(), chunk.maps.uri);
      }
    }

    const categoryPhotos = {
      "日式料理": "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80",
      "台式小吃": "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=800&q=80",
      "義式/西餐": "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=800&q=80",
      "火鍋/燒肉": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80",
      "早午餐/咖啡": "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80",
      "泰式/異國": "https://images.unsplash.com/photo-1559314809-0d155014e29e?auto=format&fit=crop&w=800&q=80",
      "甜點/飲料": "https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=800&q=80",
    };

    return parsed.map((item, idx) => {
      const lat = typeof item.lat === "number" ? item.lat : coords.lat;
      const lng = typeof item.lng === "number" ? item.lng : coords.lng;
      const distanceM = haversineMeters(coords.lat, coords.lng, lat, lng);
      const matchedUri = mapUriByTitle.get((item.name || "").toLowerCase());
      const fallbackPhoto = categoryPhotos[item.category] || categoryPhotos["台式小吃"];

      return {
        id: `gemini-${idx}`,
        name: item.name || "未命名餐廳",
        category: item.category || "餐廳",
        photos: [fallbackPhoto],
        photoSource: "Gemini + Google 地圖資料",
        rating: Number(item.rating) || 4.2,
        reviewCount: Number(item.reviewCount) || 150,
        recent6MonthsRating: Number(item.recent6MonthsRating) || Number(item.rating) || 4.1,
        lat,
        lng,
        distanceM,
        address: item.address || "請見 Google 地圖",
        hours: { text: item.hoursText || "請見 Google 地圖營業時間" },
        openNow: typeof item.openNow === "boolean" ? item.openNow : true,
        avgPrice: typeof item.avgPrice === "number" ? item.avgPrice : null,
        priceRange: item.priceRange || "請見菜單",
        menu:
          Array.isArray(item.menu) && item.menu.length > 0
            ? item.menu
            : [{ section: "招牌餐點", name: "請點擊導航查看 Google 地圖菜單", desc: "", price: null }],
        mapUrl:
          matchedUri ||
          `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name || ""} ${item.address || ""}`)}`,
      };
    });
  }

  // 完全免費：透過 OpenStreetMap Overpass API 搜尋附近真實餐廳（免 API Key）
  async function fetchOsmRestaurants(coords) {
    const [, maxDist] = state.filters.distanceRange.split("-").map(Number);
    const radius = Math.min(Math.max(maxDist || 500, 200), 1000);

    const query = `
      [out:json][timeout:20];
      (
        node["amenity"~"^(restaurant|cafe|fast_food|food_court|ice_cream)$"](around:${radius},${coords.lat},${coords.lng});
        way["amenity"~"^(restaurant|cafe|fast_food|food_court|ice_cream)$"](around:${radius},${coords.lat},${coords.lng});
        node["shop"="bakery"](around:${radius},${coords.lat},${coords.lng});
      );
      out center 60;
    `;

    const endpoints = [
      "https://overpass-api.de/api/interpreter",
      "https://overpass.kumi.systems/api/interpreter",
    ];

    let data = null;
    let lastError = null;
    for (const url of endpoints) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
          body: `data=${encodeURIComponent(query)}`,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        data = await res.json();
        break;
      } catch (err) {
        lastError = err;
      }
    }

    if (!data) {
      throw new Error(`OpenStreetMap 伺服器忙碌中（${lastError?.message || "連線失敗"}），請稍後再試。`);
    }

    const categoryPhotos = {
      "日式料理": "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80",
      "台式小吃": "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=800&q=80",
      "義式/西餐": "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=800&q=80",
      "火鍋/燒肉": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80",
      "早午餐/咖啡": "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80",
      "泰式/異國": "https://images.unsplash.com/photo-1559314809-0d155014e29e?auto=format&fit=crop&w=800&q=80",
      "甜點/飲料": "https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=800&q=80",
    };

    function mapOsmCategory(tags) {
      const cuisine = (tags.cuisine || "").toLowerCase();
      const name = (tags["name:zh-Hant"] || tags["name:zh"] || tags.name || "").toLowerCase();
      const amenity = tags.amenity || "";

      if (/japanese|ramen|sushi|izakaya|udon|curry|donburi/.test(cuisine) || /拉麵|壽司|日式|丼|咖哩|居酒屋|定食/.test(name)) {
        return "日式料理";
      }
      if (/hotpot|bbq|barbecue|korean_bbq/.test(cuisine) || /火鍋|鍋物|燒肉|燒烤|涮涮鍋/.test(name)) {
        return "火鍋/燒肉";
      }
      if (/italian|pizza|pasta|steak|burger|french|western|american/.test(cuisine) || /義大利麵|義式|披薩|牛排|漢堡|餐酒館/.test(name)) {
        return "義式/西餐";
      }
      if (/thai|vietnamese|korean|indian|mexican|southeast_asian/.test(cuisine) || /泰式|越式|韓式|印度|異國/.test(name)) {
        return "泰式/異國";
      }
      if (amenity === "cafe" || /coffee|breakfast|brunch|sandwich/.test(cuisine) || /咖啡|早午餐|早餐|吐司|cafe|coffee/.test(name)) {
        return "早午餐/咖啡";
      }
      if (amenity === "ice_cream" || tags.shop === "bakery" || /dessert|cake|bubble_tea|tea|bakery|ice_cream/.test(cuisine) || /甜點|蛋糕|烘焙|麵包|茶|豆花|冰|飲料/.test(name)) {
        return "甜點/飲料";
      }
      return "台式小吃";
    }

    function buildOsmAddress(tags) {
      if (tags["addr:full"]) return tags["addr:full"];
      const parts = [
        tags["addr:city"],
        tags["addr:district"],
        tags["addr:street"],
        tags["addr:housenumber"] ? `${tags["addr:housenumber"]}號` : "",
      ].filter(Boolean);
      return parts.length > 0 ? parts.join("") : "請點擊導航查看詳細地址";
    }

    const seenNames = new Set();
    const results = [];
    for (const el of data.elements || []) {
      const tags = el.tags || {};
      const name = tags["name:zh-Hant"] || tags["name:zh"] || tags.name;
      if (!name || seenNames.has(name)) continue;
      seenNames.add(name);

      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      if (typeof lat !== "number" || typeof lng !== "number") continue;

      const category = mapOsmCategory(tags);
      const distanceM = haversineMeters(coords.lat, coords.lng, lat, lng);
      const address = buildOsmAddress(tags);
      const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${address === "請點擊導航查看詳細地址" ? "" : address}`.trim())}`;

      results.push({
        id: `osm-${el.id}`,
        name,
        category,
        photos: [categoryPhotos[category] || categoryPhotos["台式小吃"]],
        photoSource: "OpenStreetMap 免費即時資料",
        isOsmFree: true,
        rating: null,
        reviewCount: null,
        recent6MonthsRating: null,
        lat,
        lng,
        distanceM,
        address,
        hours: { text: tags.opening_hours || "請點擊導航查看 Google 地圖營業時間" },
        openNow: true,
        avgPrice: null,
        priceRange: "請見 Google 地圖菜單與售價",
        menu: [
          {
            section: "免費地圖資料說明",
            name: "點擊下方「在 Google 地圖開啟導航」",
            desc: "即可直接查看此店家的 Google 星星評分、近半年評論、實景照片與完整菜單售價",
            price: null,
          },
        ],
        mapUrl,
      });
    }

    return results;
  }

  async function loadRestaurantsForCoords(coords) {
    state.userCoords = coords;
    const hasKey = Boolean(state.apiConfig.apiKey);

    if (state.apiConfig.mode === "osm") {
      setLocationStatus("loading", "正在免費搜尋你附近的真實餐廳…", `座標：${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
      try {
        state.restaurants = await fetchOsmRestaurants(coords);
        const accuracyText = coords.accuracy ? `（誤差約 ${Math.round(coords.accuracy)} 公尺）` : "";
        setLocationStatus(
          "active",
          coords.label || "已取得你的即時 GPS 定位（免費地圖）",
          `座標：${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}${accuracyText}`
        );
      } catch (err) {
        console.error(err);
        state.restaurants = buildMockRestaurants(coords);
        setLocationStatus("error", "免費地圖查詢暫時忙碌，已先顯示模擬資料", err.message);
      }
    } else if (state.apiConfig.mode === "gemini" && hasKey) {
      setLocationStatus("loading", "正在透過 Gemini + Google 地圖搜尋附近美食…", `座標：${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
      try {
        state.restaurants = await fetchGeminiRestaurants(coords, state.apiConfig.apiKey);
        setLocationStatus("active", coords.label || "已取得 GPS 定位（Gemini 即時搜尋）", `座標：${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
      } catch (err) {
        console.error(err);
        state.restaurants = buildMockRestaurants(coords);
        setLocationStatus("error", "Gemini API 呼叫失敗，已自動切換為模擬資料", err.message);
      }
    } else if (state.apiConfig.mode === "google_places" && hasKey) {
      setLocationStatus("loading", "正在透過 Google Places API 搜尋附近美食…", `座標：${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
      try {
        state.restaurants = await fetchGooglePlacesRestaurants(coords, state.apiConfig.apiKey);
        setLocationStatus("active", coords.label || "已取得 GPS 定位（即時 API）", `座標：${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
      } catch (err) {
        console.error(err);
        state.restaurants = buildMockRestaurants(coords);
        setLocationStatus(
          "error",
          "Google Places API 呼叫失敗，已自動切換為模擬資料",
          err.message
        );
      }
    } else {
      state.restaurants = buildMockRestaurants(coords);
      const accuracyText = coords.accuracy ? `（誤差約 ${Math.round(coords.accuracy)} 公尺）` : "";
      setLocationStatus(
        "active",
        coords.label || "已取得你的 GPS 定位",
        `座標：${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}${accuracyText}`
      );
    }

    render();
  }

  function setLocationStatus(status, title, desc) {
    els.locationDot.className = `status-dot ${status}`;
    els.locationTitle.textContent = title;
    els.locationDesc.textContent = desc;
  }

  // 開啟瀏覽器 GPS 定位
  function requestGeolocation() {
    if (!("geolocation" in navigator)) {
      setLocationStatus("error", "此瀏覽器不支援 GPS 定位", "請改用「使用範例位置」體驗功能。");
      return;
    }

    setLocationStatus("loading", "正在取得你的 GPS 定位…", "請在瀏覽器彈出視窗中允許存取位置資訊。");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        loadRestaurantsForCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          label: "已取得你的即時 GPS 定位",
        });
      },
      (err) => {
        const msgMap = {
          1: "你拒絕了定位權限，請在瀏覽器網址列重新允許位置存取，或改用「使用範例位置」。",
          2: "無法取得目前位置訊號，請確認裝置定位已開啟。",
          3: "定位逾時，請再試一次或改用「使用範例位置」。",
        };
        setLocationStatus("error", "定位失敗", msgMap[err.code] || err.message);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }

  // 套用核心條件篩選（不含類型，用來計算各類型筆數）
  function getBaseFilteredRestaurants() {
    const { minRating, minReviews, minRecentRating, distanceRange, priceRange, onlyOpen, keyword } = state.filters;
    const [minDist, maxDist] = distanceRange.split("-").map(Number);
    const kw = keyword.trim().toLowerCase();

    return state.restaurants.filter((r) => {
      if (typeof r.rating === "number" && r.rating < minRating) return false;
      if (typeof r.reviewCount === "number" && r.reviewCount < minReviews) return false;
      if (typeof r.recent6MonthsRating === "number" && r.recent6MonthsRating < minRecentRating) return false;
      if (r.distanceM < minDist || r.distanceM > maxDist) return false;
      if (priceRange !== "all" && !r.isOsmFree) {
        const [minP, maxP] = priceRange.split("-").map(Number);
        const price = getRestaurantAvgPrice(r);
        if (price == null || price < minP || price > maxP) return false;
      }
      if (onlyOpen && !r.openNow) return false;
      if (kw) {
        const inName = r.name.toLowerCase().includes(kw);
        const inCategory = r.category.toLowerCase().includes(kw);
        const inMenu = r.menu.some((m) => m.name.toLowerCase().includes(kw));
        if (!inName && !inCategory && !inMenu) return false;
      }
      return true;
    });
  }

  function getRestaurantAvgPrice(r) {
    if (typeof r.avgPrice === "number") return r.avgPrice;
    const pricedItems = (r.menu || []).filter((m) => typeof m.price === "number");
    if (pricedItems.length > 0) {
      return Math.round(pricedItems.reduce((s, m) => s + m.price, 0) / pricedItems.length);
    }
    return null;
  }

  function renderCategoryChips(baseList) {
    const counts = new Map();
    counts.set("全部", baseList.length);
    for (const r of baseList) {
      counts.set(r.category, (counts.get(r.category) || 0) + 1);
    }

    if (state.selectedCategory !== "全部" && !counts.has(state.selectedCategory)) {
      state.selectedCategory = "全部";
    }

    els.categoryChips.innerHTML = "";
    for (const [cat, count] of counts.entries()) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.role = "tab";
      btn.className = `chip ${state.selectedCategory === cat ? "active" : ""}`;
      btn.setAttribute("aria-selected", String(state.selectedCategory === cat));
      btn.innerHTML = `<span>${escapeHtml(cat)}</span><span class="chip-count">${count}</span>`;
      btn.addEventListener("click", () => {
        state.selectedCategory = cat;
        render();
      });
      els.categoryChips.appendChild(btn);
    }
  }

  function sortRestaurants(list) {
    const sorted = [...list];
    switch (state.filters.sortBy) {
      case "rating":
        sorted.sort((a, b) => b.rating - a.rating || a.distanceM - b.distanceM);
        break;
      case "recentRating":
        sorted.sort((a, b) => b.recent6MonthsRating - a.recent6MonthsRating || a.distanceM - b.distanceM);
        break;
      case "reviews":
        sorted.sort((a, b) => b.reviewCount - a.reviewCount || a.distanceM - b.distanceM);
        break;
      case "distance":
      default:
        sorted.sort((a, b) => a.distanceM - b.distanceM);
        break;
    }
    return sorted;
  }

  function render() {
    if (!state.userCoords) {
      els.categoryChips.innerHTML = "";
      els.restaurantList.innerHTML = `
        <div class="empty-state">
          <div style="font-size:2.4rem">📍</div>
          <h3>請先開啟定位搜尋附近美食</h3>
          <p>系統將自動篩選 200–500 公尺內、4.1★ 以上、評論 150 則以上、近半年 4.0★ 以上的餐廳。</p>
        </div>
      `;
      return;
    }

    const baseList = getBaseFilteredRestaurants();
    renderCategoryChips(baseList);

    const visibleList = sortRestaurants(
      state.selectedCategory === "全部"
        ? baseList
        : baseList.filter((r) => r.category === state.selectedCategory)
    );

    const [minDist, maxDist] = state.filters.distanceRange.split("-");
    els.resultsSummary.textContent = `找到 ${visibleList.length} 間符合條件的美食（總評分 ≥ ${state.filters.minRating}★、評論 ≥ ${state.filters.minReviews} 則、近半年 ≥ ${state.filters.minRecentRating}★、距離 ${minDist}–${maxDist}m）`;

    if (visibleList.length === 0) {
      els.restaurantList.innerHTML = `
        <div class="empty-state">
          <div style="font-size:2.2rem">🍽️</div>
          <h3>目前沒有符合所有條件的餐廳</h3>
          <p>可以試著放寬距離範圍、降低評分門檻，或切換其他美食類型。</p>
        </div>
      `;
      return;
    }

    els.restaurantList.innerHTML = "";
    for (const r of visibleList) {
      const walkMin = Math.max(1, Math.round(r.distanceM / 75));
      const previewItems = r.menu.slice(0, 3);
      const coverPhoto = r.photos && r.photos.length > 0 ? r.photos[0] : null;
      const photoTag = r.photoSource || (coverPhoto ? "店家示意照" : "");
      const avgPrice = getRestaurantAvgPrice(r);

      const card = document.createElement("article");
      card.className = "restaurant-card";
      card.innerHTML = `
        <div class="card-photo-wrap">
          ${
            coverPhoto
              ? `<img class="card-photo" src="${escapeHtml(coverPhoto)}" alt="${escapeHtml(r.name)} 店家照片" loading="lazy" />`
              : `<div class="card-photo-fallback"><span>🍽️</span>暫無店家照片</div>`
          }
          <span class="photo-status-pill ${r.openNow ? "open" : "closed"}">${r.openNow ? "● 營業中" : "● 已打烊"}</span>
          <span class="photo-distance-pill">${r.distanceM}m · 步行 ${walkMin} 分</span>
          ${photoTag ? `<span class="photo-source-tag">${escapeHtml(photoTag)}</span>` : ""}
        </div>

        <div class="card-body">
          <div class="card-top">
            <div>
              <div class="card-badges">
                <span class="category-pill">${escapeHtml(r.category)}</span>
                ${avgPrice != null ? `<span class="price-pill">約 NT$${avgPrice}</span>` : ""}
              </div>
              <h3 class="card-title">${escapeHtml(r.name)}</h3>
            </div>
          </div>

          <div class="rating-row">
            ${
              typeof r.rating === "number"
                ? `
                  <span class="rating-pill"><span class="star">★</span> ${r.rating.toFixed(1)}</span>
                  <span class="rating-pill recent-pill">近半年 ★ ${(r.recent6MonthsRating ?? r.rating).toFixed(1)}</span>
                  <span class="review-count">${r.reviewCount ?? 0} 則評論</span>
                `
                : `<span class="rating-pill recent-pill">免費即時地圖資料・點導航看 Google 評分與菜單</span>`
            }
          </div>

          <div class="info-list">
            <div class="info-item">
              <span aria-hidden="true">📍</span>
              <span>${escapeHtml(r.address)}</span>
            </div>
            <div class="info-item">
              <span aria-hidden="true">🕒</span>
              <span>${escapeHtml(r.hours.text)}</span>
            </div>
            <div class="info-item">
              <span aria-hidden="true">💰</span>
              <span>消費區間：${escapeHtml(r.priceRange)}</span>
            </div>
          </div>

          <div class="menu-preview">
            <p class="menu-preview-title">招牌菜單與售價</p>
            <ul class="menu-preview-list">
              ${previewItems
                .map(
                  (m) => `
                <li class="menu-preview-item">
                  <span>${escapeHtml(m.name)}</span>
                  <span class="price">${m.price != null ? `NT$${m.price}` : "見地圖"}</span>
                </li>
              `
                )
                .join("")}
            </ul>
          </div>

          <div class="card-actions">
            <button class="btn btn-primary view-menu-btn" type="button">📖 完整菜單與售價</button>
            <a class="btn btn-secondary" href="${escapeHtml(r.mapUrl)}" target="_blank" rel="noopener noreferrer">🗺️ 導航</a>
          </div>
        </div>
      `;

      const imgEl = card.querySelector(".card-photo");
      if (imgEl) {
        imgEl.addEventListener("error", () => {
          imgEl.replaceWith(createPhotoFallback());
        });
      }

      card.querySelector(".view-menu-btn").addEventListener("click", () => openMenuModal(r));
      els.restaurantList.appendChild(card);
    }
  }

  function openMenuModal(r) {
    els.menuModalCategory.textContent = r.category;
    els.menuModalTitle.textContent = r.name;
    els.menuModalMeta.textContent =
      typeof r.rating === "number"
        ? `★ ${r.rating.toFixed(1)}（${r.reviewCount} 則評論）・近半年 ★ ${(r.recent6MonthsRating ?? r.rating).toFixed(1)}・距離 ${r.distanceM} 公尺`
        : `距離 ${r.distanceM} 公尺・OpenStreetMap 免費即時資料`;
    els.menuModalMapLink.href = r.mapUrl;

    // 依菜單分類分組
    const grouped = new Map();
    for (const item of r.menu) {
      const sec = item.section || "菜單";
      if (!grouped.has(sec)) grouped.set(sec, []);
      grouped.get(sec).push(item);
    }

    let html = "";

    if (r.photos && r.photos.length > 0) {
      html += `
        <div class="modal-photos">
          ${r.photos
            .map(
              (url, idx) =>
                `<img src="${escapeHtml(url)}" alt="${escapeHtml(r.name)} 照片 ${idx + 1}" loading="lazy" />`
            )
            .join("")}
        </div>
      `;
    }

    html += `
      <div class="info-box" style="margin-bottom:16px">
        <div><strong>地址：</strong>${escapeHtml(r.address)}</div>
        <div><strong>營業時間：</strong>${escapeHtml(r.hours.text)}</div>
        <div><strong>平均消費：</strong>${escapeHtml(r.priceRange)}</div>
      </div>
    `;

    for (const [section, items] of grouped.entries()) {
      html += `
        <div class="menu-section">
          <h4>${escapeHtml(section)}</h4>
          <table class="menu-table">
            <tbody>
              ${items
                .map(
                  (m) => `
                <tr>
                  <td>
                    <strong>${escapeHtml(m.name)}</strong>
                    ${m.desc ? `<span class="menu-item-desc">${escapeHtml(m.desc)}</span>` : ""}
                  </td>
                  <td class="price-col">${m.price != null ? `NT$${m.price}` : "—"}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `;
    }

    els.menuModalBody.innerHTML = html;
    els.menuModalBody.querySelectorAll(".modal-photos img").forEach((img) => {
      img.addEventListener("error", () => img.remove());
    });
    els.menuModal.showModal();
  }

  function createPhotoFallback() {
    const div = document.createElement("div");
    div.className = "card-photo-fallback";
    div.innerHTML = "<span>🍽️</span>照片載入失敗";
    return div;
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  // 事件綁定
  els.locateBtn.addEventListener("click", requestGeolocation);
  els.demoLocationBtn.addEventListener("click", () => loadRestaurantsForCoords(DEFAULT_DEMO_COORDS));

  els.minRatingSelect.addEventListener("change", (e) => {
    state.filters.minRating = Number(e.target.value);
    render();
  });
  els.minReviewsSelect.addEventListener("change", (e) => {
    state.filters.minReviews = Number(e.target.value);
    render();
  });
  els.minRecentRatingSelect.addEventListener("change", (e) => {
    state.filters.minRecentRating = Number(e.target.value);
    render();
  });
  els.distanceRangeSelect.addEventListener("change", (e) => {
    state.filters.distanceRange = e.target.value;
    render();
  });
  els.priceRangeSelect.addEventListener("change", (e) => {
    state.filters.priceRange = e.target.value;
    render();
  });
  els.sortBySelect.addEventListener("change", (e) => {
    state.filters.sortBy = e.target.value;
    render();
  });
  els.onlyOpenCheckbox.addEventListener("change", (e) => {
    state.filters.onlyOpen = e.target.checked;
    render();
  });
  els.keywordInput.addEventListener("input", (e) => {
    state.filters.keyword = e.target.value;
    render();
  });

  els.resetFiltersBtn.addEventListener("click", () => {
    state.filters = {
      minRating: 4.1,
      minReviews: 150,
      minRecentRating: 4.0,
      distanceRange: "200-500",
      priceRange: "all",
      onlyOpen: false,
      sortBy: "distance",
      keyword: "",
    };
    state.selectedCategory = "全部";
    els.minRatingSelect.value = "4.1";
    els.minReviewsSelect.value = "150";
    els.minRecentRatingSelect.value = "4.0";
    els.distanceRangeSelect.value = "200-500";
    els.priceRangeSelect.value = "all";
    els.sortBySelect.value = "distance";
    els.onlyOpenCheckbox.checked = false;
    els.keywordInput.value = "";
    render();
  });

  // Modal 關閉（含點擊背景關閉）
  function bindDialogClose(dialog, closeBtns) {
    closeBtns.forEach((btn) => btn.addEventListener("click", () => dialog.close()));
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  bindDialogClose(els.menuModal, [els.closeMenuModalBtn, els.closeMenuModalFooterBtn]);
  bindDialogClose(els.apiModal, [els.closeApiModalBtn]);

  // API 設定 Modal
  els.openApiModalBtn.addEventListener("click", () => {
    els.dataSourceSelect.value = state.apiConfig.mode;
    els.apiKeyInput.value = state.apiConfig.apiKey;
    els.apiModal.showModal();
  });

  els.apiSettingsForm.addEventListener("submit", (e) => {
    e.preventDefault();
    saveApiConfig({
      mode: els.dataSourceSelect.value,
      apiKey: els.apiKeyInput.value.trim(),
    });
    els.apiModal.close();
    if (state.userCoords) {
      loadRestaurantsForCoords(state.userCoords);
    }
  });

  els.clearApiKeyBtn.addEventListener("click", () => {
    saveApiConfig({ mode: "osm", apiKey: "" });
    els.dataSourceSelect.value = "osm";
    els.apiKeyInput.value = "";
    els.apiModal.close();
    if (state.userCoords) {
      loadRestaurantsForCoords(state.userCoords);
    }
  });

  // 初始化：頁面載入時自動開啟定位搜尋
  updateDataSourceBadge();
  render();
  requestGeolocation();
})();
