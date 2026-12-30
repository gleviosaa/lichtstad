import { lang } from './text';

/** What a place is, for places without an address: the map data knows only its own English words. */
const KINDS: Record<string, [string, string]> = {
  fast_food: ['Hızlı yemek', 'Fast food'], restaurant: ['Restoran', 'Restaurant'], park: ['Park', 'Park'], clothes: ['Giyim', 'Clothes'], hairdresser: ['Kuaför', 'Hairdresser'], cafe: ['Kafe', 'Café'], yes: ['Dükkân', 'Shop'],
  swimming_pool: ['Yüzme havuzu', 'Swimming pool'], beauty: ['Güzellik salonu', 'Beauty salon'], fitness_centre: ['Spor salonu', 'Gym'], pub: ['Pub', 'Pub'], bicycle: ['Bisikletçi', 'Bicycle shop'], community_centre: ['Mahalle merkezi', 'Community centre'],
  sports_centre: ['Spor merkezi', 'Sports centre'], jewelry: ['Kuyumcu', 'Jeweller'], bar: ['Bar', 'Bar'], massage: ['Masaj', 'Massage'], car_repair: ['Oto tamir', 'Car repair'], attraction: ['Gezilecek yer', 'Sight'], kiosk: ['Büfe', 'Kiosk'],
  shoes: ['Ayakkabı', 'Shoes'], bed: ['Yatak mağazası', 'Beds'], marketplace: ['Pazar', 'Market'], car: ['Oto galeri', 'Car dealer'], variety_store: ['Ucuzluk mağazası', 'Variety store'], supermarket: ['Süpermarket', 'Supermarket'],
  optician: ['Gözlükçü', 'Optician'], florist: ['Çiçekçi', 'Florist'], bakery: ['Fırın', 'Bakery'], furniture: ['Mobilya', 'Furniture'], convenience: ['Market', 'Corner shop'], butcher: ['Kasap', 'Butcher'], mobile_phone: ['Telefoncu', 'Phone shop'],
  cannabis: ['Coffeeshop', 'Coffeeshop'], chemist: ['Kozmetik ve bakım', 'Chemist'], interior_decoration: ['Ev dekorasyonu', 'Interior shop'], wine: ['Şarapçı', 'Wine shop'], coffee: ['Kahveci', 'Coffee shop'], gallery: ['Galeri', 'Gallery'],
  computer: ['Bilgisayarcı', 'Computer shop'], ice_cream: ['Dondurmacı', 'Ice cream'], theatre: ['Tiyatro', 'Theatre'], sports: ['Spor mağazası', 'Sports shop'], zoo: ['Hayvanat bahçesi', 'Zoo'], stadium: ['Stadyum', 'Stadium'],
  library: ['Kütüphane', 'Library'], hotel: ['Otel', 'Hotel'], copyshop: ['Fotokopici', 'Copy shop'], toys: ['Oyuncakçı', 'Toy shop'], gift: ['Hediyelik', 'Gift shop'], chocolate: ['Çikolatacı', 'Chocolate shop'], hifi: ['Ses sistemleri', 'Hi-fi shop'],
  cheese: ['Peynirci', 'Cheese shop'], tattoo: ['Dövmeci', 'Tattoo studio'], fuel: ['Benzinlik', 'Petrol station'], cinema: ['Sinema', 'Cinema'], farm: ['Çiftlik ürünleri', 'Farm shop'], books: ['Kitapçı', 'Bookshop'], craft: ['El işi malzemeleri', 'Craft shop'],
  second_hand: ['İkinci el', 'Second-hand shop'], tea: ['Çaycı', 'Tea shop'], deli: ['Şarküteri', 'Delicatessen'], money_lender: ['Kredi ofisi', 'Money lender'], tailor: ['Terzi', 'Tailor'], antiques: ['Antikacı', 'Antiques'], cosmetics: ['Kozmetik', 'Cosmetics'],
  musical_instrument: ['Müzik aletleri', 'Musical instruments'], kitchen: ['Mutfak mağazası', 'Kitchens'], outpost: ['Teslim noktası', 'Pick-up point'], pet: ['Evcil hayvan dükkânı', 'Pet shop'], art: ['Sanat dükkânı', 'Art shop'], baby_goods: ['Bebek mağazası', 'Baby shop'],
  music: ['Plakçı', 'Record shop'], laundry: ['Çamaşırhane', 'Laundry'], dry_cleaning: ['Kuru temizleme', 'Dry cleaner'], bathroom_furnishing: ['Banyo mağazası', 'Bathrooms'], mall: ['Alışveriş merkezi', 'Shopping centre'], university: ['Üniversite', 'University'], museum: ['Müze', 'Museum'],
};
export const kindName = (type: string) => { const k = KINDS[type]; if (k) return k[lang === 'tr' ? 0 : 1]; const s = type.replaceAll('_', ' '); return s.charAt(0).toUpperCase() + s.slice(1); };
