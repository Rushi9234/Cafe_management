import type { DemoOrder, DemoOrderStatus } from '@/lib/demo-store';
import { t, type Lang } from '@/lib/i18n';

const DEMO_NAMES_HI: Record<string, string> = {
  'Masala Chai': 'मसाला चाय',
  'Fresh ginger and cardamom tea.': 'ताज़ा अदरक और इलायची की चाय।',
  'Cold Coffee': 'कोल्ड कॉफ़ी',
  'Thick blended iced coffee.': 'गाढ़ी ब्लेंडेड आइस्ड कॉफ़ी।',
  'Iced Latte': 'आइस्ड लाते',
  'Double espresso poured over chilled milk.': 'ठंडे दूध पर डबल एस्प्रेसो।',
  'Crispy Herb Burger': 'क्रिस्पी हर्ब बर्गर',
  'Crispy herb patty with house sauce.': 'हाउस सॉस के साथ क्रिस्पी हर्ब पैटी।',
  'Veg Cheese Grill Sandwich': 'वेज चीज़ ग्रिल सैंडविच',
  'Toasted 3-layer sandwich with melted cheese & chutney.': 'पिघले चीज़ और चटनी वाला 3-लेयर टोस्टेड सैंडविच।',
  'Classic Vada Pav': 'क्लासिक वड़ा पाव',
  'Spiced potato fritter inside buttered pav with garlic chutney.': 'मक्खन पाव और लहसुन चटनी के साथ मसालेदार वड़ा।',
  'Masala Fries': 'मसाला फ्राइज़',
  'Crisp golden fries with house spice blend.': 'हाउस मसालों के साथ कुरकुरी सुनहरी फ्राइज़।',
  'Peri Peri Fries': 'पेरी पेरी फ्राइज़',
  'Tangy chilli-garlic dusted fries with mayo dip.': 'चटपटे मिर्च-लहसुन मसाले और मेयो डिप के साथ फ्राइज़।',
  'Cheese Corn Pizza': 'चीज़ कॉर्न पिज़्ज़ा',
  'Mozzarella & sweet corn.': 'मोज़रेला और स्वीट कॉर्न।',
  'Margherita Pizza': 'मार्गेरिटा पिज़्ज़ा',
  'Classic tomato basil sauce with mozzarella.': 'क्लासिक टमाटर बेसिल सॉस और मोज़रेला।',
  'Warm Chocolate Brownie': 'गरम चॉकलेट ब्राउनी',
  'Served warm with chocolate drizzle.': 'चॉकलेट ड्रिज़ल के साथ गरमा-गरम।',
  'Cookie Cream Bowl': 'कुकी क्रीम बाउल',
  'Crunchy cookies & cream dessert.': 'क्रंची कुकीज़ और क्रीम डेज़र्ट।',
  'Belgian Choco Waffle': 'बेल्जियन चोको वॉफ़ल',
  'Crisp warm waffle with Belgian dark chocolate.': 'बेल्जियन डार्क चॉकलेट के साथ गरम क्रिस्प वॉफ़ल।',
  'Belgian Chocolate Shake': 'बेल्जियन चॉकलेट शेक',
  'Rich dark cocoa blended with chilled milk & cream.': 'ठंडे दूध और क्रीम के साथ गाढ़ा डार्क कोको शेक।',
  'Samosa & Chai Combo': 'समोसा और चाय कॉम्बो',
  'Crisp spiced samosa served hot with tamarind & mint chutney.': 'इमली और पुदीने की चटनी के साथ गरम कुरकुरा समोसा।',
  'Butter Pav Bhaji': 'बटर पाव भाजी',
  'Slow-simmered mashed veggies finished with roasted pav.': 'मक्खन में सिके पाव के साथ स्वादिष्ट मसालेदार भाजी।',

  'Chai & Coffee': 'चाय और कॉफ़ी',
  'Sandwiches & Burgers': 'सैंडविच और बर्गर',
  'Pizzas & Fries': 'पिज़्ज़ा और फ्राइज़',
  'Waffles & Desserts': 'वॉफ़ल और डेज़र्ट',
  Restored: 'वापस लाए गए',

  Regular: 'सामान्य',
  Large: 'बड़ा',
  Classic: 'क्लासिक',
  'Double Cheese': 'डबल चीज़',
  '8 inch': '8 इंच',
  '10 inch': '10 इंच',
  Single: 'एक के लिए',
  Sharing: 'साझा',

  'Extra Ginger': 'अतिरिक्त अदरक',
  'Ice Cream Scoop': 'आइसक्रीम स्कूप',
  'Extra Espresso Shot': 'एक्स्ट्रा एस्प्रेसो शॉट',
  'Extra Cheese': 'एक्स्ट्रा चीज़',
  'Cheese Dip': 'चीज़ डिप',
  'Extra Mozzarella': 'एक्स्ट्रा मोज़रेला',
  'Vanilla Scoop': 'वेनिला स्कूप',
  'Berry Compote': 'बेरी कॉम्पोट',

  'Demo Owner': 'डेमो मालिक',
  'Demo Manager': 'डेमो मैनेजर',
  'Demo Kitchen': 'डेमो रसोई',
  'Guest changed mind': 'ग्राहक ने मन बदला',
  'Guest cancelled': 'ग्राहक ने रद्द किया',
  'Cancelled by staff': 'स्टाफ़ द्वारा रद्द',
  'Less spicy': 'कम तीखा',
};

const DEMO_NAMES_MR: Record<string, string> = {
  'Masala Chai': 'मसाला चहा',
  'Fresh ginger and cardamom tea.': 'ताज्या आल्याचा आणि वेलचीचा चहा.',
  'Cold Coffee': 'कोल्ड कॉफी',
  'Thick blended iced coffee.': 'दाट ब्लेंडेड आइस्ड कॉफी.',
  'Iced Latte': 'आइस्ड लाते',
  'Double espresso poured over chilled milk.': 'थंड दुधावर डबल एस्प्रेसो.',
  'Crispy Herb Burger': 'क्रिस्पी हर्ब बर्गर',
  'Crispy herb patty with house sauce.': 'खास सॉससह कुरकुरीत हर्ब पॅटी.',
  'Veg Cheese Grill Sandwich': 'व्हेज चीज ग्रिल सँडविच',
  'Toasted 3-layer sandwich with melted cheese & chutney.': 'मेल्टेड चीज आणि चटणीसह 3-लेयर टोस्टेड सँडविच.',
  'Classic Vada Pav': 'क्लासिक वडा पाव',
  'Spiced potato fritter inside buttered pav with garlic chutney.': 'बटर पाव आणि लसूण चटणीसह मसालेदार बटाटा वडा.',
  'Masala Fries': 'मसाला फ्राइज',
  'Crisp golden fries with house spice blend.': 'खास मसाल्यांसह कुरकुरीत सोनेरी फ्राइज.',
  'Peri Peri Fries': 'पेरी पेरी फ्राइज',
  'Tangy chilli-garlic dusted fries with mayo dip.': 'चटपटीत मिरची-लसूण मसाला आणि मेयो डिपसह फ्राइज.',
  'Cheese Corn Pizza': 'चीज कॉर्न पिझ्झा',
  'Mozzarella & sweet corn.': 'मोझरेला आणि स्वीट कॉर्न.',
  'Margherita Pizza': 'मार्गेरिटा पिझ्झा',
  'Classic tomato basil sauce with mozzarella.': 'क्लासिक टोमॅटो बेसिल सॉस आणि मोझरेला.',
  'Warm Chocolate Brownie': 'गरम चॉकलेट ब्राउनी',
  'Served warm with chocolate drizzle.': 'चॉकलेट ड्रिझलसह गरमागरम.',
  'Cookie Cream Bowl': 'कुकी क्रीम बाउल',
  'Crunchy cookies & cream dessert.': 'क्रंची कुकीज आणि क्रीम डेझर्ट.',
  'Belgian Choco Waffle': 'बेल्जियन चोको वॉफल',
  'Crisp warm waffle with Belgian dark chocolate.': 'बेल्जियन डार्क चॉकलेटसह गरम कुरकुरीत वॉफल.',
  'Belgian Chocolate Shake': 'बेल्जियन चॉकलेट शेक',
  'Rich dark cocoa blended with chilled milk & cream.': 'थंड दूध आणि क्रीमसह रिच डार्क कोको शेक.',
  'Samosa & Chai Combo': 'समोसा आणि चहा कॉम्बो',
  'Crisp spiced samosa served hot with tamarind & mint chutney.': 'चिंच आणि पुदिन्याच्या चटणीसह गरम कुरकुरीत समोसा.',
  'Butter Pav Bhaji': 'बटर पाव भाजी',
  'Slow-simmered mashed veggies finished with roasted pav.': 'बटरमध्ये भाजलेल्या पावासोबत चविष्ट भाजी.',

  'Chai & Coffee': 'चहा आणि कॉफी',
  'Sandwiches & Burgers': 'सँडविच आणि बर्गर',
  'Pizzas & Fries': 'पिझ्झा आणि फ्राइज',
  'Waffles & Desserts': 'वॉफल आणि डेझर्ट',
  Restored: 'पुन्हा आणलेले',

  Regular: 'साधे',
  Large: 'मोठा',
  Classic: 'क्लासिक',
  'Double Cheese': 'डबल चीज',
  '8 inch': '8 इंच',
  '10 inch': '10 इंच',
  Single: 'एकासाठी',
  Sharing: 'शेअरिंग',

  'Extra Ginger': 'अतिरिक्त आले',
  'Ice Cream Scoop': 'आइसक्रीम स्कूप',
  'Extra Espresso Shot': 'एक्स्ट्रा एस्प्रेसो शॉट',
  'Extra Cheese': 'अतिरिक्त चीज',
  'Cheese Dip': 'चीज डिप',
  'Extra Mozzarella': 'अतिरिक्त मोझरेला',
  'Vanilla Scoop': 'व्हॅनिला स्कूप',
  'Berry Compote': 'बेरी कॉम्पोट',

  'Demo Owner': 'डेमो मालक',
  'Demo Manager': 'डेमो मॅनेजर',
  'Demo Kitchen': 'डेमो किचन',
  'Guest changed mind': 'ग्राहकाने मन बदलले',
  'Guest cancelled': 'ग्राहकाने रद्द केले',
  'Cancelled by staff': 'स्टाफने रद्द केले',
  'Less spicy': 'कमी तिखट',
};

export function localizeDemoText(text: string, lang: Lang): string {
  if (lang === 'hi') return DEMO_NAMES_HI[text] ?? t(lang, text);
  if (lang === 'mr') return DEMO_NAMES_MR[text] ?? t(lang, text);
  return text;
}

export function getDemoOrderStatusLabel(
  lang: Lang,
  status: DemoOrderStatus,
  guestView = false
): string {
  switch (status) {
    case 'new':
      return guestView ? t(lang, 'Received') : t(lang, 'New');
    case 'cooking':
      return t(lang, 'Cooking');
    case 'ready':
      return t(lang, 'Ready');
    case 'done':
      return t(lang, 'Done');
    case 'cancelled':
      return t(lang, 'Cancelled');
  }
}

export function getDemoModeLabel(lang: Lang, mode: DemoOrder['mode']): string {
  if (mode === 'dine_in') return t(lang, 'Dine in');
  if (mode === 'delivery') return t(lang, 'Delivery');
  return t(lang, 'Pickup');
}

export function getDemoPayLabel(
  lang: Lang,
  pay: DemoOrder['payMethod']
): string {
  return pay === 'upi' ? t(lang, 'UPI') : t(lang, 'Pay at counter');
}

export function getDemoBookingStatusLabel(
  lang: Lang,
  status: 'pending' | 'confirmed' | 'declined'
): string {
  if (status === 'confirmed') return t(lang, 'Confirmed');
  if (status === 'declined') return t(lang, 'Declined');
  return t(lang, 'Pending');
}

export function getDemoRoleLabel(lang: Lang, role: string): string {
  if (role === 'owner') return t(lang, 'Owner');
  if (role === 'manager') return t(lang, 'Manager');
  if (role === 'kitchen') return t(lang, 'Kitchen');
  return role;
}
