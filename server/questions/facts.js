// General knowledge, science and English, kept as lists of settled facts.
// One row makes a question in either direction. Wrong options come from the same list, so they are always plausible.
// Row: English | Hindi || English | Hindi. A blank Hindi half means the English is used in both.
import { mcq } from './util.js';

const parse = (text) => text.trim().split('\n').map((l) => l.split('||').map((s) => { const [en, hi] = s.split('|').map((x) => x.trim()); return hi ? { en, hi } : { en }; }));
const hi = (x) => x.hi || x.en;

/** ask/back: question wording for each direction, with {} for the item. Leave out `back` if the reverse has two answers. */
const list = (topic, level, ask, back, rows) => {
  const data = parse(rows);
  return (r, n) => {
    const flip = back && r.next() < 0.5, [q, a] = flip ? [1, 0] : [0, 1], row = r.pick(data), [en, h] = flip ? back : ask;
    const other = r.shuffle(data.filter((x) => x[a].en !== row[a].en && x[q].en !== row[q].en)).map((x) => x[a]);
    return mcq(r, n, { topic, level, en: en.replace('{}', row[q].en), hi: h?.replace('{}', hi(row[q])), right: row[a], wrong: other, why: `${row[0].en}: ${row[1].en}.`, whyHi: h ? `${hi(row[0])}: ${hi(row[1])}।` : undefined });
  };
};

export const facts = {
  capitals: list('Geography', 'easy', ['What is the capital of {}?', '{} की राजधानी क्या है?'], ['{} is the capital of which state?', '{} किस राज्य की राजधानी है?'], `
Assam|असम||Dispur|दिसपुर
Arunachal Pradesh|अरुणाचल प्रदेश||Itanagar|ईटानगर
Chhattisgarh|छत्तीसगढ़||Raipur|रायपुर
Goa|गोवा||Panaji|पणजी
Gujarat|गुजरात||Gandhinagar|गांधीनगर
Jharkhand|झारखंड||Ranchi|राँची
Karnataka|कर्नाटक||Bengaluru|बेंगलुरु
Kerala|केरल||Thiruvananthapuram|तिरुवनंतपुरम
Madhya Pradesh|मध्य प्रदेश||Bhopal|भोपाल
Manipur|मणिपुर||Imphal|इंफाल
Meghalaya|मेघालय||Shillong|शिलांग
Mizoram|मिज़ोरम||Aizawl|आइज़ोल
Nagaland|नागालैंड||Kohima|कोहिमा
Odisha|ओडिशा||Bhubaneswar|भुवनेश्वर
Rajasthan|राजस्थान||Jaipur|जयपुर
Sikkim|सिक्किम||Gangtok|गंगटोक
Telangana|तेलंगाना||Hyderabad|हैदराबाद
Tripura|त्रिपुरा||Agartala|अगरतला
Bihar|बिहार||Patna|पटना
Uttar Pradesh|उत्तर प्रदेश||Lucknow|लखनऊ`),
  parks: list('Environment', 'medium', ['In which state is {}?', '{} किस राज्य में है?'], null, `
Kaziranga National Park|काज़ीरंगा राष्ट्रीय उद्यान||Assam|असम
Gir National Park|गिर राष्ट्रीय उद्यान||Gujarat|गुजरात
Jim Corbett National Park|जिम कॉर्बेट राष्ट्रीय उद्यान||Uttarakhand|उत्तराखंड
Periyar National Park|पेरियार राष्ट्रीय उद्यान||Kerala|केरल
Ranthambore National Park|रणथंभौर राष्ट्रीय उद्यान||Rajasthan|राजस्थान
Kanha National Park|कान्हा राष्ट्रीय उद्यान||Madhya Pradesh|मध्य प्रदेश
Dudhwa National Park|दुधवा राष्ट्रीय उद्यान||Uttar Pradesh|उत्तर प्रदेश
Simlipal National Park|सिमलीपाल राष्ट्रीय उद्यान||Odisha|ओडिशा
Tadoba National Park|ताडोबा राष्ट्रीय उद्यान||Maharashtra|महाराष्ट्र
Keibul Lamjao National Park|केइबुल लामजाओ राष्ट्रीय उद्यान||Manipur|मणिपुर
Valmiki National Park|वाल्मीकि राष्ट्रीय उद्यान||Bihar|बिहार
Betla National Park|बेतला राष्ट्रीय उद्यान||Jharkhand|झारखंड
Great Himalayan National Park|ग्रेट हिमालयन राष्ट्रीय उद्यान||Himachal Pradesh|हिमाचल प्रदेश
Dachigam National Park|दाचीगाम राष्ट्रीय उद्यान||Jammu and Kashmir|जम्मू और कश्मीर`),
  dams: list('Geography', 'medium', ['On which river is {} built?', '{} किस नदी पर बना है?'], null, `
Hirakud Dam|हीराकुंड बाँध||Mahanadi|महानदी
Bhakra Dam|भाखड़ा बाँध||Sutlej|सतलुज
Sardar Sarovar Dam|सरदार सरोवर बाँध||Narmada|नर्मदा
Tehri Dam|टिहरी बाँध||Bhagirathi|भागीरथी
Nagarjuna Sagar Dam|नागार्जुन सागर बाँध||Krishna|कृष्णा
Mettur Dam|मेट्टूर बाँध||Kaveri|कावेरी
Rihand Dam|रिहंद बाँध||Rihand|रिहंद
Idukki Dam|इडुक्की बाँध||Periyar|पेरियार
Ukai Dam|उकाई बाँध||Tapi|तापी
Gandhi Sagar Dam|गांधी सागर बाँध||Chambal|चंबल
Salal Dam|सलाल बाँध||Chenab|चिनाब
Pong Dam|पोंग बाँध||Beas|ब्यास`),
  articles: list('Polity', 'medium', ['Which Article of the Constitution deals with {}?', 'संविधान का कौन-सा अनुच्छेद {} से संबंधित है?'], ['What does {} of the Constitution deal with?', 'संविधान का {} किससे संबंधित है?'], `
equality before law|विधि के समक्ष समता||Article 14|अनुच्छेद 14
abolition of untouchability|अस्पृश्यता के अंत||Article 17|अनुच्छेद 17
protection of life and personal liberty|प्राण और दैहिक स्वतंत्रता के संरक्षण||Article 21|अनुच्छेद 21
free and compulsory education for children of 6 to 14 years|6 से 14 वर्ष के बच्चों की निःशुल्क और अनिवार्य शिक्षा||Article 21A|अनुच्छेद 21A
the right to move the Supreme Court to enforce fundamental rights|मौलिक अधिकार लागू कराने हेतु उच्चतम न्यायालय जाने के अधिकार||Article 32|अनुच्छेद 32
organisation of village panchayats|ग्राम पंचायतों के संगठन||Article 40|अनुच्छेद 40
the uniform civil code|समान नागरिक संहिता||Article 44|अनुच्छेद 44
fundamental duties|मौलिक कर्तव्यों||Article 51A|अनुच्छेद 51A
impeachment of the President|राष्ट्रपति पर महाभियोग||Article 61|अनुच्छेद 61
the Attorney General of India|भारत के महान्यायवादी||Article 76|अनुच्छेद 76
the definition of a Money Bill|धन विधेयक की परिभाषा||Article 110|अनुच्छेद 110
the annual financial statement (Budget)|वार्षिक वित्तीय विवरण (बजट)||Article 112|अनुच्छेद 112
ordinances made by the President|राष्ट्रपति द्वारा अध्यादेश||Article 123|अनुच्छेद 123
the Finance Commission|वित्त आयोग||Article 280|अनुच्छेद 280
the Election Commission|निर्वाचन आयोग||Article 324|अनुच्छेद 324
a national emergency|राष्ट्रीय आपातकाल||Article 352|अनुच्छेद 352
President's rule in a state|राज्य में राष्ट्रपति शासन||Article 356|अनुच्छेद 356
a financial emergency|वित्तीय आपातकाल||Article 360|अनुच्छेद 360
amendment of the Constitution|संविधान संशोधन||Article 368|अनुच्छेद 368`),
  founders: list('History', 'medium', ['Who founded {}?', '{} की स्थापना किसने की?'], ['Which of these was founded by {}?', '{} ने इनमें से किसकी स्थापना की?'], `
the Maurya dynasty|मौर्य वंश||Chandragupta Maurya|चंद्रगुप्त मौर्य
the Shunga dynasty|शुंग वंश||Pushyamitra Shunga|पुष्यमित्र शुंग
the Pala dynasty|पाल वंश||Gopala|गोपाल
the Slave dynasty of Delhi|दिल्ली का गुलाम वंश||Qutb-ud-din Aibak|कुतुबुद्दीन ऐबक
the Khalji dynasty|खिलजी वंश||Jalaluddin Khalji|जलालुद्दीन खिलजी
the Tughlaq dynasty|तुगलक वंश||Ghiyasuddin Tughlaq|गयासुद्दीन तुगलक
the Sayyid dynasty|सैयद वंश||Khizr Khan|खिज्र खाँ
the Lodi dynasty|लोदी वंश||Bahlul Lodi|बहलोल लोदी
the Mughal empire in India|भारत में मुगल साम्राज्य||Babur|बाबर
the Brahmo Samaj|ब्रह्म समाज||Raja Ram Mohan Roy|राजा राममोहन राय
the Arya Samaj|आर्य समाज||Swami Dayananda Saraswati|स्वामी दयानंद सरस्वती
the Ramakrishna Mission|रामकृष्ण मिशन||Swami Vivekananda|स्वामी विवेकानंद
the Satyashodhak Samaj|सत्यशोधक समाज||Jyotirao Phule|ज्योतिराव फुले
the Forward Bloc|फॉरवर्ड ब्लॉक||Subhas Chandra Bose|सुभाष चंद्र बोस
the Servants of India Society|सर्वेंट्स ऑफ इंडिया सोसाइटी||Gopal Krishna Gokhale|गोपाल कृष्ण गोखले`),
  years: list('History', 'medium', ['In which year did {} take place?', '{} किस वर्ष में हुआ/हुई?'], ['Which of these took place in {}?', 'इनमें से कौन-सी घटना {} में हुई?'], `
the Battle of Plassey|प्लासी की लड़ाई||1757
the Battle of Buxar|बक्सर की लड़ाई||1764
the First Battle of Panipat|पानीपत की पहली लड़ाई||1526
the Second Battle of Panipat|पानीपत की दूसरी लड़ाई||1556
the Third Battle of Panipat|पानीपत की तीसरी लड़ाई||1761
the Battle of Khanwa|खानवा की लड़ाई||1527
the Battle of Haldighati|हल्दीघाटी की लड़ाई||1576
the first session of the Indian National Congress|भारतीय राष्ट्रीय कांग्रेस का पहला अधिवेशन||1885
the partition of Bengal|बंगाल का विभाजन||1905
the Champaran Satyagraha|चंपारण सत्याग्रह||1917
the Jallianwala Bagh massacre|जलियाँवाला बाग हत्याकांड||1919
the Chauri Chaura incident|चौरी चौरा कांड||1922
the Dandi March|दांडी यात्रा||1930
the launch of the Quit India Movement|भारत छोड़ो आंदोलन का आरंभ||1942`),
  units: list('Physics', 'easy', ['What is the SI unit of {}?', '{} का SI मात्रक क्या है?'], ['{} is the SI unit of which quantity?', '{} किस राशि का SI मात्रक है?'], `
force|बल||newton|न्यूटन
pressure|दाब||pascal|पास्कल
power|शक्ति||watt|वाट
electric charge|विद्युत आवेश||coulomb|कूलॉम
electric resistance|विद्युत प्रतिरोध||ohm|ओम
electric potential difference|विभवांतर||volt|वोल्ट
capacitance|धारिता||farad|फैरड
frequency|आवृत्ति||hertz|हर्ट्ज़
magnetic flux|चुंबकीय फ्लक्स||weber|वेबर
inductance|प्रेरकत्व||henry|हेनरी
luminous intensity|ज्योति तीव्रता||candela|कैंडेला
radioactivity|रेडियोसक्रियता||becquerel|बेकेरल
power of a lens|लेंस की क्षमता||dioptre|डायोप्टर
electric current|विद्युत धारा||ampere|एम्पियर`),
  formulas: list('Chemistry', 'easy', ['What is the chemical formula of {}?', '{} का रासायनिक सूत्र क्या है?'], ['{} is the formula of which substance?', '{} किस पदार्थ का सूत्र है?'], `
baking soda|खाने का सोडा||NaHCO₃
washing soda|धावन सोडा||Na₂CO₃·10H₂O
gypsum|जिप्सम||CaSO₄·2H₂O
plaster of Paris|प्लास्टर ऑफ पेरिस||CaSO₄·½H₂O
quicklime|बिना बुझा चूना||CaO
slaked lime|बुझा चूना||Ca(OH)₂
bleaching powder|विरंजक चूर्ण||CaOCl₂
caustic soda|कास्टिक सोडा||NaOH
caustic potash|कास्टिक पोटाश||KOH
blue vitriol|नीला थोथा||CuSO₄·5H₂O
common salt|साधारण नमक||NaCl
limestone|चूना पत्थर||CaCO₃
laughing gas|हास्य गैस||N₂O
marsh gas|मार्श गैस||CH₄`),
  symbols: list('Chemistry', 'easy', ['What is the chemical symbol of {}?', '{} का रासायनिक प्रतीक क्या है?'], ['{} is the symbol of which element?', '{} किस तत्व का प्रतीक है?'], `
gold|सोना||Au
silver|चाँदी||Ag
iron|लोहा||Fe
lead|सीसा||Pb
tin|टिन||Sn
sodium|सोडियम||Na
potassium|पोटैशियम||K
mercury|पारा||Hg
copper|ताँबा||Cu
tungsten|टंगस्टन||W
antimony|एंटिमनी||Sb
magnesium|मैग्नीशियम||Mg
manganese|मैंगनीज़||Mn
phosphorus|फॉस्फोरस||P`),
  vitamins: list('Biology', 'easy', ['{} is caused by a lack of which nutrient?', '{} किस पोषक तत्व की कमी से होता है?'], null, `
Scurvy|स्कर्वी||Vitamin C|विटामिन C
Rickets|रिकेट्स||Vitamin D|विटामिन D
Night blindness|रतौंधी||Vitamin A|विटामिन A
Beriberi|बेरी-बेरी||Vitamin B1|विटामिन B1
Pellagra|पेलाग्रा||Vitamin B3|विटामिन B3
Goitre|घेंघा||Iodine|आयोडीन
Delayed clotting of blood|रक्त का देर से जमना||Vitamin K|विटामिन K`),
  body: list('Biology', 'medium', ['Which of these is {}?', 'इनमें से {} कौन-सा है?'], null, `
the largest gland in the human body|मानव शरीर की सबसे बड़ी ग्रंथि||Liver|यकृत
the largest organ of the human body|मानव शरीर का सबसे बड़ा अंग||Skin|त्वचा
the longest bone in the human body|मानव शरीर की सबसे लंबी हड्डी||Femur|फीमर
the smallest bone in the human body|मानव शरीर की सबसे छोटी हड्डी||Stapes|स्टेपीज़
the part of the cell called its powerhouse|कोशिका का पावरहाउस||Mitochondrion|माइटोकॉन्ड्रिया
the filtering unit of the kidney|वृक्क की छनन इकाई||Nephron|नेफ्रॉन
the cell that carries nerve signals|तंत्रिका संकेत ले जाने वाली कोशिका||Neuron|न्यूरॉन
the pigment that carries oxygen in blood|रक्त में ऑक्सीजन ले जाने वाला वर्णक||Haemoglobin|हीमोग्लोबिन
the hormone that lowers blood sugar|रक्त शर्करा घटाने वाला हार्मोन||Insulin|इंसुलिन
the green pigment of plants|पौधों का हरा वर्णक||Chlorophyll|क्लोरोफिल`),
  instruments: list('Physics', 'easy', ['What does a {} measure?', '{} से क्या मापा जाता है?'], ['Which instrument measures {}?', '{} मापने का यंत्र कौन-सा है?'], `
barometer|बैरोमीटर||atmospheric pressure|वायुमंडलीय दाब
hygrometer|हाइग्रोमीटर||humidity|आर्द्रता
anemometer|एनीमोमीटर||wind speed|पवन की चाल
seismograph|सिस्मोग्राफ||earthquake waves|भूकंपीय तरंगें
lactometer|लैक्टोमीटर||purity of milk|दूध की शुद्धता
ammeter|एमीटर||electric current|विद्युत धारा
voltmeter|वोल्टमीटर||potential difference|विभवांतर
odometer|ओडोमीटर||distance travelled by a vehicle|वाहन द्वारा तय दूरी
sphygmomanometer|स्फिग्मोमैनोमीटर||blood pressure|रक्तचाप
pyrometer|पायरोमीटर||very high temperature|बहुत उच्च ताप
fathometer|फैदोमीटर||depth of the sea|समुद्र की गहराई`),
  discoveries: list('General Science', 'medium', ['Who is credited with the discovery of {}?', '{} की खोज का श्रेय किसे है?'], null, `
penicillin|पेनिसिलिन||Alexander Fleming|अलेक्जेंडर फ्लेमिंग
X-rays|एक्स-रे||Wilhelm Röntgen|विल्हेम रॉन्टजन
the electron|इलेक्ट्रॉन||J. J. Thomson|जे. जे. थॉमसन
the neutron|न्यूट्रॉन||James Chadwick|जेम्स चैडविक
the smallpox vaccine|चेचक का टीका||Edward Jenner|एडवर्ड जेनर
blood groups|रक्त समूह||Karl Landsteiner|कार्ल लैंडस्टीनर
natural radioactivity|प्राकृतिक रेडियोसक्रियता||Henri Becquerel|हेनरी बेकेरल
electromagnetic induction|विद्युत चुंबकीय प्रेरण||Michael Faraday|माइकल फैराडे
the laws of planetary motion|ग्रहों की गति के नियम||Johannes Kepler|जोहानेस केप्लर
the circulation of blood|रक्त परिसंचरण||William Harvey|विलियम हार्वे`),
  headquarters: list('Static GK', 'medium', ['Where is the headquarters of {}?', '{} का मुख्यालय कहाँ है?'], null, `
UNESCO|यूनेस्को||Paris|पेरिस
the World Bank|विश्व बैंक||Washington, D.C.|वाशिंगटन, डी.सी.
the International Court of Justice|अंतर्राष्ट्रीय न्यायालय||The Hague|द हेग
the International Atomic Energy Agency|अंतर्राष्ट्रीय परमाणु ऊर्जा एजेंसी||Vienna|वियना
the Food and Agriculture Organization|खाद्य एवं कृषि संगठन||Rome|रोम
the World Trade Organization|विश्व व्यापार संगठन||Geneva|जिनेवा
the Asian Development Bank|एशियाई विकास बैंक||Manila|मनीला
SAARC|सार्क||Kathmandu|काठमांडू
the International Maritime Organization|अंतर्राष्ट्रीय समुद्री संगठन||London|लंदन
ASEAN|आसियान||Jakarta|जकार्ता
the Asian Infrastructure Investment Bank|एशियाई अवसंरचना निवेश बैंक||Beijing|बीजिंग
the United Nations|संयुक्त राष्ट्र||New York|न्यूयॉर्क`),
  dances: list('Art and Culture', 'easy', ['{} is a traditional dance of which state?', '{} किस राज्य का पारंपरिक नृत्य है?'], null, `
Kathakali|कथकली||Kerala|केरल
Bihu|बिहू||Assam|असम
Garba|गरबा||Gujarat|गुजरात
Ghoomar|घूमर||Rajasthan|राजस्थान
Bharatanatyam|भरतनाट्यम||Tamil Nadu|तमिलनाडु
Kuchipudi|कुचिपुड़ी||Andhra Pradesh|आंध्र प्रदेश
Lavani|लावणी||Maharashtra|महाराष्ट्र
Yakshagana|यक्षगान||Karnataka|कर्नाटक
Odissi|ओडिसी||Odisha|ओडिशा
Bhangra|भांगड़ा||Punjab|पंजाब`),
  books: list('Books and Authors', 'medium', ['Who wrote {}?', '{} के लेखक कौन हैं?'], ['Which of these was written by {}?', '{} ने इनमें से कौन-सी रचना लिखी?'], `
Arthashastra|अर्थशास्त्र||Kautilya|कौटिल्य
Meghaduta|मेघदूत||Kalidasa|कालिदास
Harshacharita|हर्षचरित||Banabhatta|बाणभट्ट
Indica|इंडिका||Megasthenes|मेगस्थनीज़
Rajatarangini|राजतरंगिणी||Kalhana|कल्हण
Akbarnama|अकबरनामा||Abul Fazl|अबुल फ़ज़ल
Gita Govinda|गीत गोविंद||Jayadeva|जयदेव
Anandamath|आनंदमठ||Bankim Chandra Chattopadhyay|बंकिम चंद्र चट्टोपाध्याय
Gitanjali|गीतांजलि||Rabindranath Tagore|रवींद्रनाथ ठाकुर
Godaan|गोदान||Premchand|प्रेमचंद
The Discovery of India|भारत एक खोज||Jawaharlal Nehru|जवाहरलाल नेहरू
Mudrarakshasa|मुद्राराक्षस||Vishakhadatta|विशाखदत्त`),
  economy: list('Economy', 'medium', ['Which term means {}?', '{} के लिए कौन-सा शब्द है?'], ['What does "{}" mean?', '"{}" का क्या अर्थ है?'], `
the rate at which the RBI lends to banks for a short time against securities|प्रतिभूतियों पर बैंकों को RBI के अल्पकालिक ऋण की दर||repo rate|रेपो दर
the share of deposits a bank must keep in cash with the RBI|जमा का वह भाग जो बैंक को RBI के पास नकद रखना होता है||cash reserve ratio|नकद आरक्षित अनुपात
a lasting rise in the general level of prices|सामान्य मूल्य स्तर में लगातार वृद्धि||inflation|मुद्रास्फीति
total government spending minus receipts other than borrowing|उधार को छोड़कर प्राप्तियों पर कुल सरकारी व्यय की अधिकता||fiscal deficit|राजकोषीय घाटा
fiscal deficit minus interest payments|राजकोषीय घाटा घटा ब्याज भुगतान||primary deficit|प्राथमिक घाटा
high inflation with slow growth and high unemployment|ऊँची मुद्रास्फीति के साथ धीमी वृद्धि और बेरोज़गारी||stagflation|स्टैगफ्लेशन
the sale of government shares in public companies|सार्वजनिक कंपनियों में सरकारी हिस्सेदारी की बिक्री||disinvestment|विनिवेश
a tax on goods brought in from other countries|दूसरे देशों से लाए गए माल पर कर||customs duty|सीमा शुल्क
a market with only one seller|केवल एक विक्रेता वाला बाज़ार||monopoly|एकाधिकार
a market with a few large sellers|कुछ बड़े विक्रेताओं वाला बाज़ार||oligopoly|अल्पाधिकार`),
  bihar: list('Bihar', 'medium', ['{}: in which district of Bihar is it?', '{}: यह बिहार के किस ज़िले में है?'], null, `
Ruins of Nalanda University|नालंदा विश्वविद्यालय के अवशेष||Nalanda|नालंदा
Mahabodhi Temple|महाबोधि मंदिर||Gaya|गया
Ashokan pillar at Kolhua|कोल्हुआ का अशोक स्तंभ||Muzaffarpur|मुज़फ़्फ़रपुर
Sher Shah Suri's tomb|शेरशाह सूरी का मकबरा||Rohtas|रोहतास
Ruins of Vikramshila University|विक्रमशिला विश्वविद्यालय के अवशेष||Bhagalpur|भागलपुर
Kesariya Stupa|केसरिया स्तूप||East Champaran|पूर्वी चंपारण
Barabar Caves|बराबर गुफाएँ||Jehanabad|जहानाबाद
Golghar|गोलघर||Patna|पटना`),
  jharkhand: list('Jharkhand', 'medium', ['{} is linked with which place or district of Jharkhand?', '{} झारखंड के किस स्थान या ज़िले से जुड़ा है?'], null, `
Baidyanath Temple|बैद्यनाथ मंदिर||Deoghar|देवघर
Parasnath Hill|पारसनाथ पहाड़ी||Giridih|गिरिडीह
Tata Steel's first plant|टाटा स्टील का पहला संयंत्र||Jamshedpur|जमशेदपुर
Hundru Falls|हुंडरू जलप्रपात||Ranchi|राँची
Rajrappa Temple|रजरप्पा मंदिर||Ramgarh|रामगढ़
Betla National Park|बेतला राष्ट्रीय उद्यान||Latehar|लातेहार
The coalfield at Jharia|झरिया का कोयला क्षेत्र||Dhanbad|धनबाद`),
  up: list('Uttar Pradesh', 'medium', ['{} is in or near which city of Uttar Pradesh?', '{} उत्तर प्रदेश के किस शहर में या उसके पास है?'], null, `
Taj Mahal|ताजमहल||Agra|आगरा
Dhamek Stupa|धमेख स्तूप||Varanasi|वाराणसी
Bara Imambara|बड़ा इमामबाड़ा||Lucknow|लखनऊ
Krishna Janmabhoomi|कृष्ण जन्मभूमि||Mathura|मथुरा
Triveni Sangam|त्रिवेणी संगम||Prayagraj|प्रयागराज
Gorakhnath Temple|गोरखनाथ मंदिर||Gorakhpur|गोरखपुर
Rani Lakshmibai's fort|रानी लक्ष्मीबाई का किला||Jhansi|झाँसी`),
  ranks: list('Defence', 'medium', ['{}: which rank is its equal in the Indian Navy?', '{}: भारतीय नौसेना में इसके समान पद कौन-सा है?'], null, `
General (Army)|जनरल (थल सेना)||Admiral|एडमिरल
Lieutenant General (Army)|लेफ्टिनेंट जनरल (थल सेना)||Vice Admiral|वाइस एडमिरल
Major General (Army)|मेजर जनरल (थल सेना)||Rear Admiral|रियर एडमिरल
Brigadier (Army)|ब्रिगेडियर (थल सेना)||Commodore|कमोडोर
Colonel (Army)|कर्नल (थल सेना)||Captain|कैप्टन
Lieutenant Colonel (Army)|लेफ्टिनेंट कर्नल (थल सेना)||Commander|कमांडर
Major (Army)|मेजर (थल सेना)||Lieutenant Commander|लेफ्टिनेंट कमांडर`),

  synonyms: list('Synonyms', 'medium', ['Choose the word closest in meaning to "{}".'], null, `
abundant||plentiful
brief||concise
candid||frank
diligent||hardworking
eminent||distinguished
feeble||weak
genuine||authentic
hostile||unfriendly
immense||enormous
jubilant||overjoyed
lethal||deadly
meticulous||careful
novice||beginner
obstinate||stubborn
prudent||wise
reluctant||unwilling
scarce||rare
tranquil||peaceful
vivid||bright
wrath||anger
adversity||misfortune
conceal||hide
commence||begin
dwindle||shrink`),
  antonyms: list('Antonyms', 'medium', ['Choose the word opposite in meaning to "{}".'], null, `
ancient||modern
ascend||descend
barren||fertile
bold||timid
condemn||praise
expand||contract
frugal||extravagant
humble||arrogant
lenient||strict
optimistic||pessimistic
permanent||temporary
rigid||flexible
scarcity||abundance
transparent||opaque
victory||defeat
voluntary||compulsory
artificial||natural
hinder||assist
sober||drunk
vague||clear`),
  idioms: list('Idioms', 'medium', ['What does the idiom "{}" mean?'], null, `
once in a blue moon||very rarely
to burn the midnight oil||to work or study late into the night
a blessing in disguise||something good that first seemed bad
to let the cat out of the bag||to reveal a secret by mistake
to hit the nail on the head||to say exactly the right thing
to turn a deaf ear||to refuse to listen
a piece of cake||something very easy
to cry over spilt milk||to regret what cannot be undone
to bite the bullet||to face something hard with courage
to beat about the bush||to avoid coming to the point
to pull someone's leg||to tease someone
to be in hot water||to be in trouble
to give the cold shoulder||to ignore someone on purpose
to call it a day||to stop working on something
to add fuel to the fire||to make a bad situation worse`),
  oneWord: list('One Word Substitution', 'medium', ['Choose one word for: {}'], null, `
a person who cannot read or write||illiterate
a person who loves books||bibliophile
one who does not believe in God||atheist
one who can use both hands equally well||ambidextrous
a speech made without preparation||extempore
that which cannot be corrected||incorrigible
a government by the people||democracy
one who eats human flesh||cannibal
a place where bees are kept||apiary
the study of birds||ornithology
a person who walks on foot||pedestrian
the killing of one's own brother||fratricide
one who knows everything||omniscient
that which can be easily broken||fragile
a person who looks at the bright side||optimist
a list of books at the end of a work||bibliography`),
  prepositions: list('Fill in the Blanks', 'easy', ['Fill in the blank with the correct word: {}'], null, `
She has been living here ___ 2015.||since
He is good ___ mathematics.||at
They were accused ___ theft.||of
The cat jumped ___ the river and swam across.||into
I prefer tea ___ coffee.||to
The minister presided ___ the meeting.||over
She is married ___ a doctor.||to
He has been working ___ six hours without a break.||for
The bridge was built ___ local engineers.||by
We must abide ___ the rules.||by
I congratulated her ___ her success.||on
He insisted ___ paying the bill.||on
The bottle is full ___ water.||of
This road leads ___ the station.||to`),
};

/** Lists where all but one option must be made up by hand: the wrong spellings, the sentence with the error. */
const fixed = (topic, level, en, rows) => {
  const data = rows.trim().split('\n').map((l) => l.split('|').map((x) => x.trim()));
  return (r, n) => { const [right, ...wrong] = r.pick(data), last = wrong.length > 4 ? wrong.pop() : null; return mcq(r, n, { topic, level, en, right, wrong, why: last || `The correct spelling is "${right}".` }); };
};
facts.spelling = fixed('Spelling', 'easy', 'Choose the correctly spelt word.', `
accommodation|accomodation|acommodation|accommodasion|acomodation
committee|commitee|comittee|committe|comitee
embarrass|embarass|embarras|emberrass|embaras
entrepreneur|entreprenuer|enterpreneur|entrepeneur|entreprener
occurrence|occurence|ocurrence|occurrance|ocurence
millennium|millenium|milennium|millenniam|milenium
privilege|priviledge|privelege|previlege|privilage
questionnaire|questionaire|questionnare|questionairre|questionnair
maintenance|maintainance|maintenence|maintanance|maintainence
conscience|consciense|conscence|concience|consience
separate|seperate|separete|seperete|saparate
guarantee|gaurantee|garantee|guarentee|guarrantee
lieutenant|leiutenant|lieutenent|leutenant|liutenant
rhythm|rythm|rhythem|rythem|rhythym
perseverance|perseverence|persaverance|perservance|persevirance`);
facts.errors = fixed('Error Detection', 'medium', 'Choose the sentence that has no error.', `
Each of the boys has done his work.|Each of the boys have done his work.|Each of the boy has done his work.|Each of the boys have did his work.|Each of boys has did his work.|"Each" is singular, so it takes "has".
Neither of the two answers is correct.|Neither of the two answers are correct.|Neither of the two answer is correct.|Neither of two answers were correct.|Neither of the two answers have correct.|"Neither" is singular, so it takes "is".
She is one of the best players in the team.|She is one of the best player in the team.|She is one of best players in the team.|She is one of the better players in all team.|She are one of the best players in the team.|"One of the" is followed by a plural noun.
He has lived here for ten years.|He is living here since ten years.|He has lived here since ten years.|He lives here from ten years.|He have lived here for ten years.|Use "for" with a length of time and the present perfect.
The news is not good today.|The news are not good today.|The news were not good today.|The news have not good today.|The newses are not good today.|"News" is singular.
I look forward to meeting you.|I look forward to meet you.|I look forward for meeting you.|I am look forward to meet you.|I looking forward to meeting you.|"Look forward to" is followed by the -ing form.
He did not go to school yesterday.|He did not went to school yesterday.|He does not went to school yesterday.|He not go to school yesterday.|He did not gone to school yesterday.|After "did not" use the base form of the verb.
If I had known, I would have helped.|If I would have known, I would have helped.|If I had known, I will have helped.|If I have known, I would helped.|If I knew, I will have helped.|An unreal past condition takes "had known" and "would have helped".
The number of students is rising.|The number of students are rising.|The number of student is rising.|The numbers of students is rising.|The number of students were rising now.|"The number of" is singular.
She gave me some useful advice.|She gave me some useful advices.|She gave me an useful advice.|She gave me a useful advices.|She gave to me some useful advices.|"Advice" cannot be counted, so it has no plural.
Hardly had he left when it began to rain.|Hardly he had left when it began to rain.|Hardly had he left than it began to rain.|Hardly did he left when it began to rain.|Hardly had he leave when it began to rain.|"Hardly had ... when" is the correct pair and order.
My brother is senior to me.|My brother is senior than me.|My brother is more senior than me.|My brother is senior from me.|My brother are senior to me.|"Senior" takes "to".`);
facts.voice = fixed('Active and Passive Voice', 'medium', 'Choose the correct passive form.', `
The letter was written by her. (She wrote the letter.)|The letter is written by her. (She wrote the letter.)|The letter has written by her. (She wrote the letter.)|The letter was wrote by her. (She wrote the letter.)|The letter had written by her. (She wrote the letter.)|Simple past active becomes "was/were" + past participle.
The road is being repaired. (They are repairing the road.)|The road is repaired. (They are repairing the road.)|The road was being repaired. (They are repairing the road.)|The road has been repaired. (They are repairing the road.)|The road is been repaired. (They are repairing the road.)|Present continuous becomes "is/are being" + past participle.
The work will be finished by him. (He will finish the work.)|The work would be finished by him. (He will finish the work.)|The work will finished by him. (He will finish the work.)|The work is finished by him. (He will finish the work.)|The work will being finished by him. (He will finish the work.)|"Will finish" becomes "will be finished".
The thief has been caught by the police. (The police have caught the thief.)|The thief was caught by the police. (The police have caught the thief.)|The thief has caught by the police. (The police have caught the thief.)|The thief had been caught by the police. (The police have caught the thief.)|The thief is being caught by the police. (The police have caught the thief.)|"Have caught" becomes "has been caught".
Mangoes are liked by children. (Children like mangoes.)|Mangoes were liked by children. (Children like mangoes.)|Mangoes is liked by children. (Children like mangoes.)|Mangoes are being liked by children. (Children like mangoes.)|Mangoes have liked by children. (Children like mangoes.)|Simple present becomes "is/are" + past participle.`);
