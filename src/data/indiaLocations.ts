export interface StateInfo {
  name: string;
  type: 'State' | 'Union Territory';
  region: 'North' | 'West' | 'Central' | 'East' | 'South' | 'Northeast' | 'Islands';
  districts: string[];
  keyMandis: string[];
}

export const BRAND_ASSETS = {
  logoCutout: '/assets/eagrifoodchain-logo.png',
  iconCutout: '/assets/eagrifoodchain-icon.png',
  heroHarvest: '/src/assets/images/hero_bharat_harvest_1796918572770.jpg',
  rabiGrains: '/src/assets/images/market_rabi_grains_1796918574163.jpg',
  kharifPaddy: '/src/assets/images/market_kharif_paddy_1796918574337.jpg',
  zaidProduce: '/src/assets/images/market_zaid_produce_1796918576578.jpg',
  agriMachinery: '/src/assets/images/market_agri_machinery_1796918576662.jpg',
  agriInputs: '/src/assets/images/market_agri_inputs_1796918578730.jpg',
} as const;

/**
 * Complete 28 Indian States + 8 Union Territories with agricultural districts and APMC mandis.
 */
export const INDIA_STATES_AND_UTS: StateInfo[] = [
  { name: 'Andhra Pradesh', type: 'State', region: 'South', districts: ['Guntur', 'Krishna', 'East Godavari', 'Kurnool', 'Anantapur', 'Chittoor'], keyMandis: ['Guntur Mirchi Yard', 'Vijayawada Rythu', 'Adoni Mandi'] },
  { name: 'Arunachal Pradesh', type: 'State', region: 'Northeast', districts: ['Papum Pare', 'East Siang', 'Lohit', 'West Kameng'], keyMandis: ['Pasighat APMC', 'Naharlagun Market'] },
  { name: 'Assam', type: 'State', region: 'Northeast', districts: ['Kamrup', 'Nagaon', 'Jorhat', 'Dibrugarh', 'Barpeta', 'Sonitpur'], keyMandis: ['Pamohi Guwahati', 'Nagaon Grain Yard', 'Jorhat APMC'] },
  { name: 'Bihar', type: 'State', region: 'East', districts: ['Patna', 'Muzaffarpur', 'Purnia', 'Rohtas', 'Bhagalpur', 'Nalanda', 'Begusarai'], keyMandis: ['Gulabbagh Purnia', 'Sasaram Grain Market', 'Muzaffarpur Mandi'] },
  { name: 'Chhattisgarh', type: 'State', region: 'Central', districts: ['Raipur', 'Bilaspur', 'Durg', 'Dhamtari', 'Rajnandgaon'], keyMandis: ['Raipur Krishi Upaj', 'Dhamtari Paddy Mandi'] },
  { name: 'Goa', type: 'State', region: 'West', districts: ['North Goa', 'South Goa'], keyMandis: ['Mapusa Market Yard', 'Margao APMC'] },
  { name: 'Gujarat', type: 'State', region: 'West', districts: ['Rajkot', 'Mehsana', 'Banaskantha', 'Junagadh', 'Surat', 'Amreli', 'Anand'], keyMandis: ['Unjha APMC', 'Gondal Marketing Yard', 'Rajkot Bedi Yard'] },
  { name: 'Haryana', type: 'State', region: 'North', districts: ['Karnal', 'Hisar', 'Sirsa', 'Kurukshetra', 'Rohtak', 'Ambala', 'Kaithal'], keyMandis: ['Karnal New Grain Market', 'Sirsa Cotton Mandi', 'Taraori Basmati Yard'] },
  { name: 'Himachal Pradesh', type: 'State', region: 'North', districts: ['Shimla', 'Kangra', 'Mandi', 'Solan', 'Kullu'], keyMandis: ['Solan Sabzi Mandi', 'Parwanoo Fruit Yard'] },
  { name: 'Jharkhand', type: 'State', region: 'East', districts: ['Ranchi', 'Hazaribagh', 'Dhanbad', 'Deoghar', 'East Singhbhum'], keyMandis: ['Pandra Krishi Bazar', 'Hazaribagh APMC'] },
  { name: 'Karnataka', type: 'State', region: 'South', districts: ['Belagavi', 'Dharwad', 'Mysuru', 'Mandya', 'Davangere', 'Kalaburagi', 'Raichur'], keyMandis: ['Yeshwanthpur APMC', 'Hubballi Amargol', 'Kalaburagi Tur Yard'] },
  { name: 'Kerala', type: 'State', region: 'South', districts: ['Palakkad', 'Idukki', 'Wayanad', 'Ernakulam', 'Thrissur', 'Kottayam'], keyMandis: ['Nedumkandam Spice Yard', 'Palakkad Grain Market'] },
  { name: 'Madhya Pradesh', type: 'State', region: 'Central', districts: ['Indore', 'Sehore', 'Ujjain', 'Bhopal', 'Vidisha', 'Dewas', 'Jabalpur', 'Hoshangabad'], keyMandis: ['Indore Laxmibai Nagar', 'Sehore Sharbati Mandi', 'Neemuch Krishi Upaj'] },
  { name: 'Maharashtra', type: 'State', region: 'West', districts: ['Nashik', 'Pune', 'Nagpur', 'Latur', 'Kolhapur', 'Solapur', 'Jalgaon', 'Amravati'], keyMandis: ['Lasalgaon APMC', 'Latur Dal & Soybean Yard', 'Vashi Navi Mumbai APMC'] },
  { name: 'Manipur', type: 'State', region: 'Northeast', districts: ['Imphal West', 'Thoubal', 'Bishnupur', 'Senapati'], keyMandis: ['Imphal Lamphel Market'] },
  { name: 'Meghalaya', type: 'State', region: 'Northeast', districts: ['East Khasi Hills', 'West Garo Hills', 'Ri-Bhoi'], keyMandis: ['Shillong Mawiong Yard'] },
  { name: 'Mizoram', type: 'State', region: 'Northeast', districts: ['Aizawl', 'Lunglei', 'Champhai'], keyMandis: ['Aizawl Agri Market'] },
  { name: 'Nagaland', type: 'State', region: 'Northeast', districts: ['Dimapur', 'Kohima', 'Mokokchung'], keyMandis: ['Dimapur Agri Yard'] },
  { name: 'Odisha', type: 'State', region: 'East', districts: ['Bargarh', 'Cuttack', 'Sambalpur', 'Kalahandi', 'Puri', 'Balasore'], keyMandis: ['Bargarh Paddy Yard', 'Cuttack Chhatra Bazar'] },
  { name: 'Punjab', type: 'State', region: 'North', districts: ['Ludhiana', 'Amritsar', 'Patiala', 'Bathinda', 'Jalandhar', 'Sangrur', 'Moga'], keyMandis: ['Khanna Asia Largest Grain Market', 'Amritsar Bhagtanwala', 'Bathinda Cotton Yard'] },
  { name: 'Rajasthan', type: 'State', region: 'West', districts: ['Kota', 'Sri Ganganagar', 'Jaipur', 'Alwar', 'Jodhpur', 'Bikaner', 'Baran'], keyMandis: ['Kota Bhamashah Mandi', 'Alwar Mustard Yard', 'Bikaner Grain Mandi'] },
  { name: 'Sikkim', type: 'State', region: 'Northeast', districts: ['Gangtok', 'Namchi', 'Gyalshing'], keyMandis: ['Singtam Organic Yard'] },
  { name: 'Tamil Nadu', type: 'State', region: 'South', districts: ['Thanjavur', 'Coimbatore', 'Erode', 'Madurai', 'Salem', 'Tiruchirappalli'], keyMandis: ['Erode Turmeric Market', 'Thanjavur Delta Yard', 'Koyambedu Market'] },
  { name: 'Telangana', type: 'State', region: 'South', districts: ['Warangal', 'Nizamabad', 'Karimnagar', 'Khammam', 'Nalgonda', 'Adilabad'], keyMandis: ['Warangal Enumamula', 'Nizamabad Turmeric Yard', 'Khammam Chilli Yard'] },
  { name: 'Tripura', type: 'State', region: 'Northeast', districts: ['West Tripura', 'Gomati', 'North Tripura'], keyMandis: ['Agartala Maharajganj'] },
  { name: 'Uttar Pradesh', type: 'State', region: 'North', districts: ['Agra', 'Meerut', 'Lucknow', 'Kanpur', 'Varanasi', 'Bareilly', 'Prayagraj', 'Mathura', 'Gorakhpur'], keyMandis: ['Hapur Grain Mandi', 'Agra Krishi Utpadan', 'Kanpur Naubasta Yard'] },
  { name: 'Uttarakhand', type: 'State', region: 'North', districts: ['Udham Singh Nagar', 'Dehradun', 'Haridwar', 'Nainital'], keyMandis: ['Haldwani APMC', 'Rudrapur Grain Mandi'] },
  { name: 'West Bengal', type: 'State', region: 'East', districts: ['Bardhaman', 'Hooghly', 'Nadia', 'Murshidabad', 'Paschim Medinipur', 'Jalpaiguri'], keyMandis: ['Burdwan Rice Yard', 'Sheoraphuli Market', 'Siliguri Regulated Market'] },
  // 8 Union Territories
  { name: 'Andaman and Nicobar Islands', type: 'Union Territory', region: 'Islands', districts: ['South Andaman', 'North and Middle Andaman', 'Nicobar'], keyMandis: ['Port Blair Agri Market'] },
  { name: 'Chandigarh', type: 'Union Territory', region: 'North', districts: ['Chandigarh'], keyMandis: ['Sector 26 Grain & Sabzi Mandi'] },
  { name: 'Dadra and Nagar Haveli and Daman and Diu', type: 'Union Territory', region: 'West', districts: ['Dadra and Nagar Haveli', 'Daman', 'Diu'], keyMandis: ['Silvassa Agri Yard'] },
  { name: 'Delhi', type: 'Union Territory', region: 'North', districts: ['North Delhi', 'Najafgarh', 'Narela', 'Shahdara'], keyMandis: ['Azadpur APMC', 'Narela Grain Mandi', 'Najafgarh Mandi'] },
  { name: 'Jammu and Kashmir', type: 'Union Territory', region: 'North', districts: ['Pulwama', 'Baramulla', 'Jammu', 'Anantnag', 'Kathua'], keyMandis: ['Sopore Fruit Mandi', 'Narwal Jammu Yard'] },
  { name: 'Ladakh', type: 'Union Territory', region: 'North', districts: ['Leh', 'Kargil'], keyMandis: ['Leh Cooperative Yard'] },
  { name: 'Lakshadweep', type: 'Union Territory', region: 'Islands', districts: ['Kavaratti', 'Minicoy'], keyMandis: ['Kavaratti Coconut Coop'] },
  { name: 'Puducherry', type: 'Union Territory', region: 'South', districts: ['Puducherry', 'Karaikal'], keyMandis: ['Thattanchavady Regulated Market'] },
];

export const SEASON_CROP_CATALOG: Record<'Rabi' | 'Kharif' | 'Zaid', { crop: string; category: string; defaultVariety: string }[]> = {
  Rabi: [
    { crop: 'Wheat', category: 'Food Grains', defaultVariety: 'Sharbati MP-306' },
    { crop: 'Barley', category: 'Food Grains', defaultVariety: 'RD-2552 Feed/Malt' },
    { crop: 'Gram (Chana)', category: 'Pulses', defaultVariety: 'Desi Bold Kabuli' },
    { crop: 'Mustard', category: 'Oilseeds', defaultVariety: 'RH-749 High Oil' },
    { crop: 'Field Peas', category: 'Pulses', defaultVariety: 'Arkel Green' },
    { crop: 'Lentils (Masoor)', category: 'Pulses', defaultVariety: 'IPL-316 Small Seed' },
  ],
  Kharif: [
    { crop: 'Paddy / Basmati Rice', category: 'Food Grains', defaultVariety: 'Pusa 1121 Steam' },
    { crop: 'Maize (Makka)', category: 'Food Grains', defaultVariety: 'Yellow Hybrid Feed' },
    { crop: 'Cotton (Kapas)', category: 'Fiber Crops', defaultVariety: 'Shankar-6 Long Staple' },
    { crop: 'Soybean', category: 'Oilseeds', defaultVariety: 'JS-9560 Yellow' },
    { crop: 'Groundnut', category: 'Oilseeds', defaultVariety: 'Bold G-20 Pod' },
    { crop: 'Pearl Millet (Bajra)', category: 'Millets', defaultVariety: 'HHB-67 Improved' },
    { crop: 'Tur / Arhar Dal', category: 'Pulses', defaultVariety: 'Maruti Red Gram' },
  ],
  Zaid: [
    { crop: 'Watermelon', category: 'Summer Fruits', defaultVariety: 'Sugar Baby Dark' },
    { crop: 'Muskmelon', category: 'Summer Fruits', defaultVariety: 'Kashi Madhu' },
    { crop: 'Cucumber', category: 'Summer Vegetables', defaultVariety: 'Pusa Uday Green' },
    { crop: 'Summer Moong', category: 'Pulses', defaultVariety: 'Virat IPM-205-7' },
    { crop: 'Bitter Gourd & Okra', category: 'Summer Vegetables', defaultVariety: 'Arka Anamika' },
  ],
};

export const EQUIPMENT_CATEGORIES = [
  'Tractors',
  'Harvesters',
  'Rotavators',
  'Seed Drills',
  'Cultivators',
  'Sprayers',
  'Irrigation Pumps',
  'Threshers',
  'Agricultural Drones',
  'Power Tillers',
  'Spare Parts & Service',
] as const;

export const INPUT_CATEGORIES = [
  'Fertilizers',
  'Organic Manure',
  'Biofertilizers',
  'Certified Seeds',
  'Irrigation Products',
  'Agricultural Tools',
  'Crop Protection',
] as const;

export function getDistrictsForState(stateName: string): string[] {
  const found = INDIA_STATES_AND_UTS.find((s) => s.name === stateName);
  return found ? found.districts : [];
}
