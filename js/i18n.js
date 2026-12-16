/* ---------- Language (English / Khmer) ---------- */
const I18N = {
  en: {
    "t.login":"Staff Login","t.shop":"TV Store","t.cart":"Your Cart","t.sales":"Sales History","t.products":"Manage Products","t.users":"Manage Users","t.orders":"Customer Orders",
    "k.tv":"TV","inch":"Inch","from":"From","var_title":"Price by TV size","var_hint":"Optional. Add a price for each TV size (e.g. wall mount 32\" = $8, 50-60\" = $15). Use a single size or a range like 50-60. Customers pick the inch to see the price.","add_size":"+ Add size","k.acc":"Accessory","no_acc":"No accessories yet","tab.shop":"Home","tab.catalog":"Accessories","tab.cart":"Cart","tab.orders":"Orders","tab.sales":"Sales","tab.products":"Products","tab.users":"Users",
    "welcome":"Welcome, browse & buy","role.admin":"admin","role.manager":"manager","role.cashier":"cashier",
    "staff_login":"Staff login","logout":"Logout","lang":"Language",
    "staff_signin":"Staff sign in","username":"Username","password":"Password","login":"Login","back_shop":"← Back to shop","demo":"Demo:",
    "wrong_login":"Wrong username or password",
    "search":"Search brand or model","no_tvs":"No TVs found","loading":"Loading…","chat_tg":"Chat on Telegram","add_cart":"Add to cart",
    "order_summary":"Order summary","subtotal":"Subtotal","discount_usd":"Discount ($)","total":"Total",
    "cust_opt":"Customer name / phone (optional)","your_name":"Your name","phone":"Phone number",
    "complete_sale":"Complete Sale","buy_now":"Buy now",
    "cart_empty":"Your cart is empty","cart_empty_sub":"Add a TV from the shop to start a sale.","browse":"Browse TVs","remove":"Remove",
    "total_rev":"Total revenue","my_rev":"My revenue","orders":"Orders","avg":"Avg. order","clear_hist":"Clear history",
    "today":"Today","yesterday":"Yesterday","walkin":"Walk-in","item":"item","items":"items",
    "no_sales":"No sales yet","no_sales_sub":"Completed sales will show up here.",
    "pending_orders":"pending order(s)","confirm_sale":"Confirm sale","cancel":"Cancel","no_pending":"No pending orders","no_pending_sub":"Customer orders will show up here.",
    "brand":"Brand","model":"Model","size":"Size (inch)","price":"Price ($)","desc":"Description (optional)","add_product":"Add product","save_changes":"Save changes","cancel_edit":"Cancel edit","upload_photo":"Upload TV photo","remove_photo":"Remove photo","no_image":"No photo",
    "discount":"Discount","edit":"Edit","delete":"Delete","no_products":"No products",
    "add_user":"Add user","you":"you",
    "export_json":"Export JSON","sync":"Sync this device","sync_text":"Products, discounts and sales saved only in this browser (from before the shared database) can be uploaded so every device and account sees them.","upload_local":"Upload this device's data",
    "d.set":"Set discount","d.pct":"Percent %","d.amt":"Amount $","d.label_pct":"Discount (%)","d.label_amt":"Discount amount ($)","d.new":"New price","d.apply":"Apply",
    "ok":"OK","confirm":"Confirm",
    "conn_title":"Connection problem","conn_text":"Can't reach the server. Check your connection.",
    "expired":"Session expired","expired_text":"Please log in again.","wrong":"Something went wrong","try_again":"Please try again.",
    "del_prod":"Delete this product?","del_prod_text":"{name} will be removed for everyone.",
    "del_user":"Delete user \"{name}\"?","del_user_text":"They will no longer be able to log in.",
    "clear_q":"Clear all sales history?","clear_text":"This permanently removes every sale record for all accounts.","clear_ok":"Clear history",
    "cancel_order":"Cancel this order?","cancel_order_text":"The customer's order will be removed.","cancel_order_ok":"Cancel order","keep":"Keep",
    "cart_empty_t":"Cart is empty","cart_empty_t_text":"Add a TV to the cart first.",
    "details":"Details needed","details_text":"Please enter your name and phone number.",
    "placed":"Order placed","placed_text":"Our staff will contact you soon.","sale_done":"Sale completed","sale_done_text":"The sale was recorded.",
    "nothing":"Nothing to upload","nothing_text":"This browser has no local data to upload.",
    "up_q":"Upload this device's data?","up_text":"{p} products and {s} sales from this browser will be uploaded.\n\nThis REPLACES the products, sales and pending orders currently in the shared database.","up_ok":"Upload & replace",
    "up_done":"Upload complete","up_done_text":"All devices now show this data.",
    "mig_text":"This browser has product and sales data from before the shared database.\n\nUpload it now so every account sees it? (Replaces the default product list.)","mig_ok":"Upload","not_now":"Not now","mig_done_text":"Every account now sees this data.",
    "tg_msg":"Hello, I'm interested in {name} ({price})",
  },
  km: {
    "t.login":"ចូលគណនីបុគ្គលិក","t.shop":"ហាងទូរទស្សន៍","t.cart":"កន្ត្រករបស់អ្នក","t.sales":"ប្រវត្តិលក់","t.products":"គ្រប់គ្រងផលិតផល","t.users":"គ្រប់គ្រងអ្នកប្រើ","t.orders":"ការបញ្ជាទិញរបស់អតិថិជន",
    "k.tv":"ទូរទស្សន៍","inch":"អ៊ីញ","from":"ចាប់ពី","var_title":"តម្លៃតាមទំហំទូរទស្សន៍","var_hint":"ស្រេចចិត្ត។ បន្ថែមតម្លៃសម្រាប់ទំហំនីមួយៗ (ឧ. ជើងព្យួរ 32\" = $8, 50-60\" = $15)។ អាចប្រើទំហំតែមួយ ឬចន្លោះដូច 50-60។ អតិថិជនជ្រើសអ៊ីញដើម្បីមើលតម្លៃ។","add_size":"+ បន្ថែមទំហំ","k.acc":"គ្រឿងបន្ថែម","no_acc":"មិនទាន់មានគ្រឿងបន្ថែមទេ","tab.shop":"ទំព័រដើម","tab.catalog":"គ្រឿងបន្ថែម","tab.cart":"កន្ត្រក","tab.orders":"បញ្ជាទិញ","tab.sales":"ការលក់","tab.products":"ផលិតផល","tab.users":"អ្នកប្រើ",
    "welcome":"សូមស្វាគមន៍ មើល និងទិញ","role.admin":"អ្នកគ្រប់គ្រងធំ","role.manager":"អ្នកគ្រប់គ្រង","role.cashier":"អ្នកគិតលុយ",
    "staff_login":"ចូលគណនីបុគ្គលិក","logout":"ចាកចេញ","lang":"ភាសា",
    "staff_signin":"ចូលគណនីបុគ្គលិក","username":"ឈ្មោះអ្នកប្រើ","password":"ពាក្យសម្ងាត់","login":"ចូល","back_shop":"← ត្រឡប់ទៅហាង","demo":"សាកល្បង៖",
    "wrong_login":"ឈ្មោះអ្នកប្រើ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ",
    "search":"ស្វែងរកម៉ាក ឬម៉ូដែល","no_tvs":"រកមិនឃើញទូរទស្សន៍","loading":"កំពុងផ្ទុក…","chat_tg":"ជជែកតាម Telegram","add_cart":"ដាក់ចូលកន្ត្រក",
    "order_summary":"សង្ខេបការបញ្ជាទិញ","subtotal":"សរុបរង","discount_usd":"បញ្ចុះតម្លៃ ($)","total":"សរុប",
    "cust_opt":"ឈ្មោះ / លេខទូរស័ព្ទអតិថិជន (ស្រេចចិត្ត)","your_name":"ឈ្មោះរបស់អ្នក","phone":"លេខទូរស័ព្ទ",
    "complete_sale":"បញ្ចប់ការលក់","buy_now":"ទិញឥឡូវនេះ",
    "cart_empty":"កន្ត្រករបស់អ្នកទទេ","cart_empty_sub":"ជ្រើសរើសទូរទស្សន៍ពីហាង ដើម្បីចាប់ផ្តើមលក់។","browse":"មើលទូរទស្សន៍","remove":"លុបចេញ",
    "total_rev":"ចំណូលសរុប","my_rev":"ចំណូលរបស់ខ្ញុំ","orders":"ការបញ្ជាទិញ","avg":"មធ្យមភាគ/ការបញ្ជាទិញ","clear_hist":"សម្អាតប្រវត្តិ",
    "today":"ថ្ងៃនេះ","yesterday":"ម្សិលមិញ","walkin":"អតិថិជនទូទៅ","item":"ទំនិញ","items":"ទំនិញ",
    "no_sales":"មិនទាន់មានការលក់","no_sales_sub":"ការលក់ដែលបានបញ្ចប់នឹងបង្ហាញនៅទីនេះ។",
    "pending_orders":"ការបញ្ជាទិញកំពុងរង់ចាំ","confirm_sale":"បញ្ជាក់ការលក់","cancel":"បោះបង់","no_pending":"គ្មានការបញ្ជាទិញរង់ចាំ","no_pending_sub":"ការបញ្ជាទិញរបស់អតិថិជននឹងបង្ហាញនៅទីនេះ។",
    "brand":"ម៉ាក","model":"ម៉ូដែល","size":"ទំហំ (អ៊ីញ)","price":"តម្លៃ ($)","desc":"ការពិពណ៌នា (ស្រេចចិត្ត)","add_product":"បន្ថែមផលិតផល","save_changes":"រក្សាទុកការកែ","cancel_edit":"បោះបង់ការកែ","upload_photo":"ផ្ទុកឡើងរូបទូរទស្សន៍","remove_photo":"លុបរូបភាព","no_image":"គ្មានរូបភាព",
    "discount":"បញ្ចុះតម្លៃ","edit":"កែ","delete":"លុប","no_products":"គ្មានផលិតផល",
    "add_user":"បន្ថែមអ្នកប្រើ","you":"អ្នក",
    "export_json":"ទាញយក JSON","sync":"ធ្វើសមកាលកម្មឧបករណ៍នេះ","sync_text":"ផលិតផល ការបញ្ចុះតម្លៃ និងការលក់ដែលរក្សាទុកតែក្នុងកម្មវិធីរុករកនេះ (មុនមានមូលដ្ឋានទិន្នន័យរួម) អាចបញ្ជូនឡើង ដើម្បីឱ្យគ្រប់ឧបករណ៍ និងគណនីមើលឃើញ។","upload_local":"បញ្ជូនទិន្នន័យឧបករណ៍នេះឡើង",
    "d.set":"កំណត់ការបញ្ចុះតម្លៃ","d.pct":"ភាគរយ %","d.amt":"ចំនួនទឹកប្រាក់ $","d.label_pct":"ការបញ្ចុះតម្លៃ (%)","d.label_amt":"ចំនួនបញ្ចុះតម្លៃ ($)","d.new":"តម្លៃថ្មី","d.apply":"អនុវត្ត",
    "ok":"យល់ព្រម","confirm":"បញ្ជាក់",
    "conn_title":"បញ្ហាការតភ្ជាប់","conn_text":"មិនអាចទាក់ទងម៉ាស៊ីនមេបានទេ។ សូមពិនិត្យអ៊ីនធឺណិតរបស់អ្នក។",
    "expired":"សម័យផុតកំណត់","expired_text":"សូមចូលគណនីម្តងទៀត។","wrong":"មានបញ្ហាកើតឡើង","try_again":"សូមព្យាយាមម្តងទៀត។",
    "del_prod":"លុបផលិតផលនេះ?","del_prod_text":"{name} នឹងត្រូវលុបសម្រាប់គ្រប់គ្នា។",
    "del_user":"លុបអ្នកប្រើ \"{name}\"?","del_user_text":"ពួកគេនឹងមិនអាចចូលគណនីបានទៀតទេ។",
    "clear_q":"សម្អាតប្រវត្តិលក់ទាំងអស់?","clear_text":"នេះនឹងលុបកំណត់ត្រាលក់ទាំងអស់ជាអចិន្ត្រៃយ៍សម្រាប់គ្រប់គណនី។","clear_ok":"សម្អាតប្រវត្តិ",
    "cancel_order":"បោះបង់ការបញ្ជាទិញនេះ?","cancel_order_text":"ការបញ្ជាទិញរបស់អតិថិជននឹងត្រូវលុប។","cancel_order_ok":"បោះបង់ការបញ្ជា","keep":"រក្សាទុក",
    "cart_empty_t":"កន្ត្រកទទេ","cart_empty_t_text":"សូមដាក់ទូរទស្សន៍ចូលកន្ត្រកជាមុនសិន។",
    "details":"ត្រូវការព័ត៌មាន","details_text":"សូមបញ្ចូលឈ្មោះ និងលេខទូរស័ព្ទរបស់អ្នក។",
    "placed":"បានបញ្ជាទិញ","placed_text":"បុគ្គលិករបស់យើងនឹងទាក់ទងអ្នកក្នុងពេលឆាប់ៗ។","sale_done":"ការលក់បានបញ្ចប់","sale_done_text":"ការលក់ត្រូវបានកត់ត្រា។",
    "nothing":"គ្មានអ្វីត្រូវបញ្ជូនឡើង","nothing_text":"កម្មវិធីរុករកនេះមិនមានទិន្នន័យក្នុងឧបករណ៍ទេ។",
    "up_q":"បញ្ជូនទិន្នន័យឧបករណ៍នេះឡើង?","up_text":"ផលិតផល {p} និងការលក់ {s} ពីកម្មវិធីរុករកនេះនឹងត្រូវបញ្ជូនឡើង។\n\nនេះនឹងជំនួសផលិតផល ការលក់ និងការបញ្ជាទិញដែលកំពុងរង់ចាំក្នុងមូលដ្ឋានទិន្នន័យរួម។","up_ok":"បញ្ជូនឡើង និងជំនួស",
    "up_done":"បញ្ជូនឡើងរួចរាល់","up_done_text":"ឥឡូវនេះគ្រប់ឧបករណ៍បង្ហាញទិន្នន័យនេះ។",
    "mig_text":"កម្មវិធីរុករកនេះមានទិន្នន័យផលិតផល និងការលក់ មុនមានមូលដ្ឋានទិន្នន័យរួម។\n\nបញ្ជូនឡើងឥឡូវនេះ ដើម្បីឱ្យគ្រប់គណនីមើលឃើញ? (ជំនួសបញ្ជីផលិតផលលំនាំដើម)","mig_ok":"បញ្ជូនឡើង","not_now":"កុំទាន់","mig_done_text":"ឥឡូវនេះគ្រប់គណនីមើលឃើញទិន្នន័យនេះ។",
    "tg_msg":"សួស្តី ខ្ញុំចាប់អារម្មណ៍ {name} ({price})",
  }
};
let lang = localStorage.getItem("tv_lang") || (/^km/i.test(navigator.language || "") ? "km" : "en");
if (!I18N[lang]) lang = "en";
const t = (k, v = {}) => (I18N[lang][k] ?? I18N.en[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? "");
function applyStatic(){
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach(e => e.textContent = t(e.dataset.i18n));
  document.querySelectorAll("[data-i18n-ph]").forEach(e => e.placeholder = t(e.dataset.i18nPh));
  document.querySelectorAll("[data-i18n-aria]").forEach(e => { e.setAttribute("aria-label", t(e.dataset.i18nAria)); e.title = t(e.dataset.i18nAria); });
  document.querySelectorAll("#u-role option").forEach(o => o.textContent = t("role." + o.value));
  const b = document.getElementById("lang-btn"); if (b) b.textContent = lang === "en" ? "ខ្មែរ" : "EN";
}
