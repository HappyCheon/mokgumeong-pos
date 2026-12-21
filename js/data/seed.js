/* 기본 설정 · 샘플 메뉴 · 샘플 직원 */
'use strict';

/* ------------------------------------------------------------
   7) 기본 설정과 샘플 데이터
   ------------------------------------------------------------ */
function defaultSettings() {
  return {
    id: 'app',
    store_id: uuid(),
    store_name: '목구멍 삼겹살 수라바야',
    store_name_id: 'Mokgumeong Samgyeopsal Surabaya',
    address: 'Jl. Raya Darmo No. 12, Surabaya',
    phone: '031-555-0123',
    tax_id: '',
    currency: 'IDR',
    ui_language: 'ko',
    receipt_language: 'id',
    receipt_footer: '',
    tax_rate_bp: 1000,
    tax_inclusive: false,
    tax_label: 'PBJT',
    service_rate_bp: 0,
    service_taxable: true,
    rounding: '100',
    business_day_cutoff: '04:00',
    table_count: 8,
    table_numbers: [1, 2, 3, 4, 5, 6, 7, 8],
    krw_rate: 11.6,
    card_terminal_name: 'BCA EDC',   /* 옛 칸 (지금은 terminals 를 쓴다) */
    terminals: defaultTerminals(),
    card_ecr_enabled: false,
    card_approval_required: true,
    idle_lock_seconds: 180,
    discount_limit_bp: 500,
    order_no_prefix: '',
    device_id: 'tablet-1',
    test_mode: true,
    created_at: Date.now(),
    updated_at: Date.now()
  };
}

function sampleData() {
  var cats = [
    { id: 'c_grill', name_ko: '구이', name_id: 'Panggang', sort_order: 1, active: true },
    { id: 'c_meal', name_ko: '식사', name_id: 'Makanan', sort_order: 2, active: true },
    { id: 'c_noodle', name_ko: '면', name_id: 'Mie', sort_order: 3, active: true },
    { id: 'c_soup', name_ko: '찌개', name_id: 'Sup', sort_order: 4, active: true },
    { id: 'c_alcohol', name_ko: '주류', name_id: 'Alkohol', sort_order: 5, active: true, memo_chips: false },
    { id: 'c_drink', name_ko: '음료', name_id: 'Minuman', sort_order: 6, active: true, memo_chips: false },
    { id: 'c_extra', name_ko: '추가', name_id: 'Tambahan', sort_order: 7, active: true, memo_chips: false }
  ];
  var items = [
    { id: 'm_sam', category_id: 'c_grill', name_ko: '삼겹살', name_id: 'Samgyeopsal', price: 95000 },
    { id: 'm_mok', category_id: 'c_grill', name_ko: '목살', name_id: 'Moksal', price: 95000 },
    { id: 'm_bul', category_id: 'c_grill', name_ko: '불고기', name_id: 'Bulgogi', price: 105000 },
    { id: 'm_dwen', category_id: 'c_soup', name_ko: '된장찌개', name_id: 'Doenjang Jjigae', price: 65000 },
    { id: 'm_kim', category_id: 'c_soup', name_ko: '김치찌개', name_id: 'Kimchi Jjigae', price: 65000 },
    { id: 'm_bib', category_id: 'c_meal', name_ko: '비빔밥', name_id: 'Bibimbap', price: 75000 },
    { id: 'm_rice', category_id: 'c_meal', name_ko: '공기밥', name_id: 'Nasi Putih', price: 15000 },
    { id: 'm_guksu', category_id: 'c_noodle', name_ko: '잔치국수', name_id: 'Janchi Guksu', price: 60000 },
    { id: 'm_ramen', category_id: 'c_noodle', name_ko: '라면', name_id: 'Ramyeon', price: 45000 },
    { id: 'm_soju', category_id: 'c_alcohol', name_ko: '소주', name_id: 'Soju', price: 120000 },
    { id: 'm_beer', category_id: 'c_alcohol', name_ko: '맥주', name_id: 'Bintang', price: 60000 },
    { id: 'm_cola', category_id: 'c_drink', name_ko: '콜라', name_id: 'Coca-Cola', price: 25000 },
    { id: 'm_tea', category_id: 'c_drink', name_ko: '차', name_id: 'Teh', price: 15000 },
    { id: 'm_grill', category_id: 'c_extra', name_ko: '불판 추가', name_id: 'Extra Panggangan', price: 20000 },
    { id: 'm_let', category_id: 'c_extra', name_ko: '상추 추가', name_id: 'Extra Selada', price: 10000 }
  ];
  for (var i = 0; i < items.length; i++) {
    items[i].sold_out = false; items[i].active = true; items[i].sort_order = i + 1;
    items[i].created_at = Date.now(); items[i].updated_at = Date.now();
  }
  var groups = [], opts = [];
  function addGroup(id, itemId, nameKo, nameId, required, min, max, sort) {
    groups.push({ id: id, menu_item_id: itemId, name_ko: nameKo, name_id: nameId,
      required: required, min_select: min, max_select: max, sort_order: sort });
  }
  function addOpt(id, groupId, nameKo, nameId, delta, sort) {
    opts.push({ id: id, group_id: groupId, name_ko: nameKo, name_id: nameId,
      price_delta: delta, sort_order: sort, active: true });
  }
  /* 삼겹살 · 목살 · 불고기: 맵기(필수) + 굽기(선택) */
  var meats = [['m_sam', 'Sam'], ['m_mok', 'Mok'], ['m_bul', 'Bul']];
  for (var m = 0; m < meats.length; m++) {
    var mid = meats[m][0], sfx = meats[m][1];
    addGroup('g_heat_' + sfx, mid, '맵기', 'Level pedas', true, 1, 1, 1);
    addOpt('o_heat1_' + sfx, 'g_heat_' + sfx, '순한맛', 'Tidak pedas', 0, 1);
    addOpt('o_heat2_' + sfx, 'g_heat_' + sfx, '보통', 'Sedang', 0, 2);
    addOpt('o_heat3_' + sfx, 'g_heat_' + sfx, '매운맛', 'Pedas', 0, 3);
    addGroup('g_cook_' + sfx, mid, '굽기', 'Panggang', false, 0, 1, 2);
    addOpt('o_cook1_' + sfx, 'g_cook_' + sfx, '직접 굽기', 'Panggang sendiri', 0, 1);
    addOpt('o_cook2_' + sfx, 'g_cook_' + sfx, '구워 주세요', 'Tolong panggangkan', 10000, 2);
  }
  /* 찌개: 맵기 */
  var soups = [['m_dwen', 'Dwen'], ['m_kim', 'Kim']];
  for (var s = 0; s < soups.length; s++) {
    var sid = soups[s][0], ssfx = soups[s][1];
    addGroup('g_sheat_' + ssfx, sid, '맵기', 'Level pedas', true, 1, 1, 1);
    addOpt('o_sheat1_' + ssfx, 'g_sheat_' + ssfx, '순한맛', 'Tidak pedas', 0, 1);
    addOpt('o_sheat2_' + ssfx, 'g_sheat_' + ssfx, '보통', 'Sedang', 0, 2);
    addOpt('o_sheat3_' + ssfx, 'g_sheat_' + ssfx, '매운맛', 'Pedas', 0, 3);
  }
  /* 라면: 추가(선택) */
  addGroup('g_ram_add', 'm_ramen', '추가', 'Tambahan', false, 0, 2, 1);
  addOpt('o_ram1', 'g_ram_add', '계란', 'Telur', 5000, 1);
  addOpt('o_ram2', 'g_ram_add', '치즈', 'Keju', 8000, 2);
  addOpt('o_ram3', 'g_ram_add', '떡', 'Tteok', 6000, 3);

  var staff = [
    { id: 's_owner', name: '사장', role: 'owner', pin: '1234', discount_limit_bp: 10000, active: true },
    { id: 's_mgr', name: '데위', role: 'manager', pin: '3333', discount_limit_bp: 500, active: true },
    { id: 's_lina', name: '리나', role: 'staff', pin: '1111', discount_limit_bp: 500, active: true },
    { id: 's_sumi', name: '수미', role: 'staff', pin: '2222', discount_limit_bp: 500, active: true }
  ];
  return { categories: cats, items: items, groups: groups, options: opts, staff: staff };
}
