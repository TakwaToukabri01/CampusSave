require('dotenv').config({
  path: require('path').resolve(__dirname, '../.env'),
});

const { db, auth, firebaseConfigured } = require('../src/config/firebase');

const {
  GeoPoint,
  FieldValue,
} = require('firebase-admin/firestore');

if (!firebaseConfigured || !db || !auth) {
  console.error(
    'Firebase est désactivé. Vérifie FIREBASE_ENABLED=true dans backend/.env'
  );
  process.exit(1);
}

const DEMO_MERCHANTS = [
  {
    uid: 'seed_cafe_chez_nous_001',
    demoEmail: 'cafe.chez.nous@campussave.demo',
    demoPassword: 'ChezNous2026!',
    businessName: 'Café Chez Nous',
    description: 'Cafétéria située à proximité de l’ESSECT.',
    address: 'Avenue Ali Trad, Tunis',
    phone: '90405341',
    category: 'cafeteria',
    latitude: 36.78756691162696,
    longitude: 10.174288628836058,

    offers: [
      {
        id: 'express',
        title: 'Café Express',
        description: 'Café chaud - offre de démonstration CampusSave.',
        price: 1.9,
        originalPrice: 2.5,
        quantity: 10,
        category: 'cafeteria',
        imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/a/a5/Tazzina_di_caff%C3%A8_a_Ventimiglia.jpg',
        pickupStart: '06:00',
        pickupEnd: '22:00',
      },
      {
        id: 'cappuccino',
        title: 'Cappuccino',
        description: 'Délicieux cappuccino chaud avec une mousse de lait onctueuse.',
        price: 2,
        originalPrice: 2.5,
        quantity: 10,
        category: 'cafeteria',
        imageUrl: 'https://images.unsplash.com/photo-1570968915860-54d5c301fa9f?auto=format&fit=crop&w=800&q=80',
        pickupStart: '08:00',
        pickupEnd: '18:00',
      },
      {
        id: 'the-infusion',
        title: 'Thé infusion',
        description: 'Thé infusion chaud, idéal pour une petite pause.',
        price: 2,
        originalPrice: 2.5,
        quantity: 10,
        category: 'cafeteria',
        imageUrl: 'https://lemust.ca/wp-content/uploads/2019/11/THE-740x493.jpg',
        pickupStart: '08:00',
        pickupEnd: '18:00',
      },
      {
        id: 'citronnade',
        title: 'Citronnade',
        description: 'Boisson fraîche au citron, parfaite pour se rafraîchir.',
        price: 2.5,
        originalPrice: 3,
        quantity: 8,
        category: 'cafeteria',
        imageUrl: 'https://i0.wp.com/lespetitssecretsdelolo.com/wp-content/uploads/2025/07/Citronnade-rapide-au-blender.jpg?resize=768%2C1024&ssl=1',
        pickupStart: '09:00',
        pickupEnd: '18:00',
      },
      {
        id: 'jus-fraise',
        title: 'Jus de fraise',
        description: 'Jus de fraise frais et fruité.',
        price: 3,
        originalPrice: 3.5,
        quantity: 8,
        category: 'cafeteria',
        imageUrl: 'https://terranatmeximieux.biocoop.net/images/600/800/docs/moduledatas/63/jus-de-fraisse.webp',
        pickupStart: '09:00',
        pickupEnd: '18:00',
      },
      {
        id: 'croissant',
        title: 'Croissant',
        description: 'Croissant frais et croustillant pour le petit-déjeuner.',
        price: 1.7,
        originalPrice: 2.2,
        quantity: 12,
        category: 'boulangerie',
        imageUrl: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80',
        pickupStart: '07:00',
        pickupEnd: '17:00',
      },
      {
        id: 'pate',
        title: 'Pâté',
        description: 'Pâté salé, idéal pour une pause gourmande.',
        price: 2,
        originalPrice: 2.5,
        quantity: 10,
        category: 'boulangerie',
        imageUrl: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTYnfyJqmsV9L3ND-5e5_-BQHYT0JLH0oHmcWfTeYGztw&s=10',
        pickupStart: '08:00',
        pickupEnd: '17:00',
      },
      {
        id: 'sandwich',
        title: 'Sandwich',
        description: 'Sandwich préparé pour une pause déjeuner rapide.',
        price: 3,
        originalPrice: 4,
        quantity: 8,
        category: 'cafeteria',
        imageUrl: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80',
        pickupStart: '11:00',
        pickupEnd: '16:00',
      },
      {
        id: 'cookies',
        title: 'Cookies',
        description: 'Cookies gourmands aux pépites de chocolat.',
        price: 5,
        originalPrice: 6,
        quantity: 10,
        category: 'patisserie',
        imageUrl: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=800&q=80',
        pickupStart: '09:00',
        pickupEnd: '18:00',
      },
    ],

    surpriseBaskets: [
      {
        id: 'petit-dejeuner',
        title: 'Panier Petit-Déjeuner',
        description: 'Un assortiment surprise de croissant, pâté et boisson chaude.',
        originalPrice: 6,
        discountedPrice: 3.5,
        quantity: 8,
        category: 'cafeteria',
        imageUrl: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=800&q=80',
        pickupStart: '08:00',
        pickupEnd: '11:00',
      },
      {
        id: 'pause-gourmande',
        title: 'Panier Pause Gourmande',
        description: 'Un assortiment surprise de cookies, viennoiseries et boisson.',
        originalPrice: 8,
        discountedPrice: 4.5,
        quantity: 6,
        category: 'cafeteria',
        imageUrl: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=800&q=80',
        pickupStart: '14:00',
        pickupEnd: '18:00',
      },
    ],
  },
    {
    uid: 'seed_cafe_virage_001',
    demoEmail: 'cafe.virage@campussave.demo',
    demoPassword: 'Virage2026!',
    businessName: 'Café Virage',
    description: 'Café proposant des boissons gourmandes et une sélection de restauration rapide.',
    address: 'Tunis',
    category: 'cafeteria',
    latitude: 36.78525160066839,
    longitude: 10.174928448630316,

    offers: [
      {
        id: 'espresso',
        title: 'Espresso',
        description: 'Café espresso court, intense et aromatique.',
        price: 1.8,
        originalPrice: 2.2,
        quantity: 12,
        category: 'cafeteria',
        imageUrl: 'https://images.unsplash.com/photo-1510707577719-ae7c14805e3a?auto=format&fit=crop&w=800&q=80',
        pickupStart: '07:00',
        pickupEnd: '18:00',
      },
      {
        id: 'iced-caramel-latte',
        title: 'Iced Caramel Latte',
        description: 'Café glacé au lait avec une délicieuse touche de caramel.',
        price: 4,
        originalPrice: 5,
        quantity: 8,
        category: 'cafeteria',
        imageUrl: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80',
        pickupStart: '09:00',
        pickupEnd: '18:00',
      },
      {
        id: 'chocolat-chaud',
        title: 'Chocolat chaud',
        description: 'Boisson chaude au chocolat, onctueuse et réconfortante.',
        price: 3,
        originalPrice: 3.5,
        quantity: 8,
        category: 'cafeteria',
        imageUrl: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQZCc-BN-VyXtsNt7PxhBw0E_iRhTTUx0BUip2QZ-0oAw&s=10',
        pickupStart: '08:00',
        pickupEnd: '18:00',
      },
      {
        id: 'panini-thon',
        title: 'Panini thon',
        description: 'Panini grillé garni de thon et de fromage.',
        price: 5.5,
        originalPrice: 6.5,
        quantity: 8,
        category: 'restaurant',
        imageUrl: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR22Gcpmp-k0puNyeekKsrP5xKBdst5bt2j5yBbsWMu4A&s=10',
        pickupStart: '11:00',
        pickupEnd: '16:00',
      },
      {
        id: 'part-pizza',
        title: 'Part de pizza',
        description: 'Part de pizza à la tomate et au fromage.',
        price: 3.5,
        originalPrice: 4.5,
        quantity: 10,
        category: 'restaurant',
        imageUrl: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80',
        pickupStart: '11:00',
        pickupEnd: '17:00',
      },
      {
        id: 'crepe-chocolat',
        title: 'Crêpe chocolat',
        description: 'Crêpe sucrée garnie de chocolat.',
        price: 4.5,
        originalPrice: 5.5,
        quantity: 8,
        category: 'patisserie',
        imageUrl: 'https://images.unsplash.com/photo-1519676867240-f03562e64548?auto=format&fit=crop&w=800&q=80',
        pickupStart: '14:00',
        pickupEnd: '19:00',
      },
    ],

    surpriseBaskets: [
      {
        id: 'cafe-gourmand',
        title: 'Panier Café Gourmand',
        description: 'Un assortiment surprise de café et de douceurs sucrées.',
        originalPrice: 9,
        discountedPrice: 5,
        quantity: 6,
        category: 'cafeteria',
        imageUrl: 'https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=800&q=80',
        pickupStart: '14:00',
        pickupEnd: '18:00',
      },
      {
        id: 'snack-sale',
        title: 'Panier Snack Salé',
        description: 'Un assortiment surprise de panini et de part de pizza.',
        originalPrice: 10,
        discountedPrice: 6,
        quantity: 8,
        category: 'restaurant',
        imageUrl: 'https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=800&q=80',
        pickupStart: '12:00',
        pickupEnd: '17:00',
      },
    ],
  },

  {
    uid: 'seed_gharbi_henda_001',
    demoEmail: 'gharbi.henda@campussave.demo',
    demoPassword: 'Gharbi2026!',
    businessName: 'Gharbi Henda',
    description: 'Restaurant brunch proposant des petits-déjeuners gourmands, des plats salés et des boissons fraîches.',
    address: 'Tunis',
    category: 'restaurant',
    latitude: 36.78720579589063,
    longitude: 10.177873143370423,

    offers: [
      {
        id: 'pancakes',
        title: 'Pancakes au chocolat',
        description: 'Pancakes moelleux servis avec une généreuse garniture au chocolat.',
        price: 8,
        originalPrice: 10,
        quantity: 8,
        category: 'patisserie',
        imageUrl: 'https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&w=800&q=80',
        pickupStart: '09:00',
        pickupEnd: '16:00',
      },
      {
        id: 'avocado-toast',
        title: 'Avocado Toast',
        description: 'Pain grillé garni d’avocat frais et d’assaisonnement.',
        price: 9,
        originalPrice: 11,
        quantity: 6,
        category: 'restaurant',
        imageUrl: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80',
        pickupStart: '09:00',
        pickupEnd: '15:00',
      },
      {
        id: 'omelette-fromage',
        title: 'Omelette au fromage',
        description: 'Omelette préparée avec des œufs frais et du fromage.',
        price: 7,
        originalPrice: 8.5,
        quantity: 8,
        category: 'restaurant',
        imageUrl: 'https://images.unsplash.com/photo-1510693206972-df098062cb71?auto=format&fit=crop&w=800&q=80',
        pickupStart: '08:00',
        pickupEnd: '14:00',
      },
      {
        id: 'club-sandwich',
        title: 'Club Sandwich',
        description: 'Sandwich gourmand garni de poulet, salade et tomates.',
        price: 10,
        originalPrice: 12,
        quantity: 6,
        category: 'restaurant',
        imageUrl: 'https://images.unsplash.com/photo-1567234669003-dce7a7a88821?auto=format&fit=crop&w=800&q=80',
        pickupStart: '11:00',
        pickupEnd: '17:00',
      },
      {
        id: 'french-toast',
        title: 'French Toast',
        description: 'Pain perdu doré et moelleux, accompagné d’une touche sucrée.',
        price: 8,
        originalPrice: 10,
        quantity: 7,
        category: 'patisserie',
        imageUrl: 'https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&w=800&q=80',
        pickupStart: '09:00',
        pickupEnd: '16:00',
      },
      {
        id: 'granola-bowl',
        title: 'Granola Bowl',
        description: 'Bol gourmand de granola accompagné de fruits frais.',
        price: 7,
        originalPrice: 9,
        quantity: 6,
        category: 'restaurant',
        imageUrl: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQxgABo0yKPkBGLbQtKo9L6LIP85bPokCIftSOyk0CQ0SLugCVRtg4MEU4&s=10',
        pickupStart: '08:00',
        pickupEnd: '15:00',
      },
      {
        id: 'jus-orange',
        title: 'Jus d’orange frais',
        description: 'Jus d’orange fraîchement pressé.',
        price: 4,
        originalPrice: 5,
        quantity: 10,
        category: 'cafeteria',
        imageUrl: 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?auto=format&fit=crop&w=800&q=80',
        pickupStart: '08:00',
        pickupEnd: '17:00',
      },
      {
        id: 'iced-latte',
        title: 'Iced Latte',
        description: 'Café glacé au lait, idéal pour accompagner un brunch.',
        price: 5,
        originalPrice: 6,
        quantity: 8,
        category: 'cafeteria',
        imageUrl: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80',
        pickupStart: '09:00',
        pickupEnd: '17:00',
      },
    ],
        surpriseBaskets: [
      {
        id: 'brunch-sweet',
        title: 'Panier Brunch Sucré',
        description: 'Assortiment surprise de pancakes, french toast et douceurs.',
        originalPrice: 16,
        discountedPrice: 9,
        quantity: 5,
        category: 'patisserie',
        imageUrl: 'https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&w=800&q=80',
        pickupStart: '14:00',
        pickupEnd: '17:00',
      },
      {
        id: 'brunch-salty',
        title: 'Panier Brunch Salé',
        description: 'Assortiment surprise de sandwichs et de préparations salées.',
        originalPrice: 18,
        discountedPrice: 10,
        quantity: 5,
        category: 'restaurant',
        imageUrl: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80',
        pickupStart: '12:00',
        pickupEnd: '16:00',
      },
    ],
  },

  {
    uid: 'seed_malfouf_essect_001',
    demoEmail: 'malfouf.essect@campussave.demo',
    demoPassword: 'Malfouf2026!',
    businessName: 'Malfouf devant ESSECT',
    description: 'Point de restauration rapide situé devant ESSECT.',
    address: 'Devant ESSECT, Tunis',
    category: 'restaurant',
    latitude: 36.7871383,
    longitude: 10.1745793,

    offers: [
      {
        id: 'malfouf-classique',
        title: 'Malfouf classique',
        description: 'Malfouf traditionnel préparé avec une garniture savoureuse.',
        price: 4,
        originalPrice: 5,
        quantity: 10,
        category: 'restaurant',
        imageUrl: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80',
        pickupStart: '11:00',
        pickupEnd: '17:00',
      },
      {
        id: 'malfouf-fromage',
        title: 'Malfouf fromage',
        description: 'Malfouf garni de fromage fondant.',
        price: 4.5,
        originalPrice: 5.5,
        quantity: 8,
        category: 'restaurant',
        imageUrl: 'https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=800&q=80',
        pickupStart: '11:00',
        pickupEnd: '17:00',
      },
      {
        id: 'malfouf-thon',
        title: 'Malfouf thon',
        description: 'Malfouf garni de thon et d’ingrédients frais.',
        price: 5,
        originalPrice: 6,
        quantity: 8,
        category: 'restaurant',
        imageUrl: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80',
        pickupStart: '11:00',
        pickupEnd: '17:00',
      },
      {
        id: 'fricassé',
        title: 'Fricassé tunisien',
        description: 'Fricassé traditionnel tunisien, idéal pour une pause rapide.',
        price: 3,
        originalPrice: 4,
        quantity: 12,
        category: 'restaurant',
        imageUrl: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80',
        pickupStart: '10:00',
        pickupEnd: '17:00',
      },
    ],

    surpriseBaskets: [
      {
        id: 'panier-malouf',
        title: 'Panier Malfouf',
        description: 'Assortiment surprise de malfouf et de spécialités salées.',
        originalPrice: 10,
        discountedPrice: 5,
        quantity: 6,
        category: 'restaurant',
        imageUrl: 'https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=800&q=80',
        pickupStart: '15:00',
        pickupEnd: '17:00',
      },
      {
        id: 'panier-snack',
        title: 'Panier Snack Tunisien',
        description: 'Sélection surprise de snacks tunisiens disponibles en fin de journée.',
        originalPrice: 9,
        discountedPrice: 4.5,
        quantity: 6,
        category: 'restaurant',
        imageUrl: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80',
        pickupStart: '15:00',
        pickupEnd: '17:00',
      },
    ],
  },
];
async function ensureDemoAuthUser(merchant) {
  let userRecord;

  try {
    userRecord = await auth.getUser(merchant.uid);

    if (
      userRecord.email &&
      userRecord.email.toLowerCase() !== merchant.demoEmail.toLowerCase()
    ) {
      throw new Error(
        `L'UID ${merchant.uid} est déjà associé à ${userRecord.email}`
      );
    }

    userRecord = await auth.updateUser(merchant.uid, {
      email: merchant.demoEmail,
      password: merchant.demoPassword,
      displayName: merchant.businessName,
      emailVerified: true,
      disabled: false,
    });

    console.log(`Compte Auth mis à jour : ${merchant.demoEmail}`);
  } catch (error) {
    if (error.code !== 'auth/user-not-found') {
      throw error;
    }

    let existingEmailUser;

    try {
      existingEmailUser = await auth.getUserByEmail(merchant.demoEmail);
    } catch (emailError) {
      if (emailError.code !== 'auth/user-not-found') {
        throw emailError;
      }
    }

    if (existingEmailUser) {
      throw new Error(
        `L'adresse ${merchant.demoEmail} est déjà associée à un autre UID Firebase (${existingEmailUser.uid}).`
      );
    }

    userRecord = await auth.createUser({
      uid: merchant.uid,
      email: merchant.demoEmail,
      password: merchant.demoPassword,
      displayName: merchant.businessName,
      emailVerified: true,
      disabled: false,
    });

    console.log(`Compte Auth créé : ${merchant.demoEmail}`);
  }

  return userRecord;
}

async function seedMerchant(merchant) {
  console.log(`\nTraitement de ${merchant.businessName}...`);

  await ensureDemoAuthUser(merchant);

  const merchantRef = db.collection('merchants').doc(merchant.uid);
  const userRef = db.collection('users').doc(merchant.uid);

  const merchantSnapshot = await merchantRef.get();

  if (
    merchantSnapshot.exists &&
    merchantSnapshot.data().demoSeed !== true
  ) {
    throw new Error(
      `Le document merchants/${merchant.uid} existe et n'est pas identifié comme seed démo.`
    );
  }

  const userSnapshot = await userRef.get();

  if (
    userSnapshot.exists &&
    userSnapshot.data().demoSeed !== true
  ) {
    throw new Error(
      `Le document users/${merchant.uid} existe et n'est pas identifié comme seed démo.`
    );
  }

  const batch = db.batch();
  const timestamp = FieldValue.serverTimestamp();

  const merchantData = {
    uid: merchant.uid,
    email: merchant.demoEmail,
    businessName: merchant.businessName,
    description: merchant.description,
    address: merchant.address,
    phone: merchant.phone || '',
    category: merchant.category,
    location: new GeoPoint(
      merchant.latitude,
      merchant.longitude
    ),
    latitude: merchant.latitude,
    longitude: merchant.longitude,
    role: 'merchant',
    status: 'active',
    approvalStatus: 'approved',
    isApproved: true,
    approved: true,
    demoSeed: true,
    isDemo: true,
    updatedAt: timestamp,
  };

  if (!merchantSnapshot.exists) {
    merchantData.createdAt = timestamp;
  }

  batch.set(merchantRef, merchantData, { merge: true });

  const userData = {
    uid: merchant.uid,
    email: merchant.demoEmail,
    name: merchant.businessName,
    displayName: merchant.businessName,
    businessName: merchant.businessName,
    role: 'merchant',
    status: 'active',
    approvalStatus: 'approved',
    isApproved: true,
    demoSeed: true,
    isDemo: true,
    updatedAt: timestamp,
  };

  if (!userSnapshot.exists) {
    userData.createdAt = timestamp;
  }

  batch.set(userRef, userData, { merge: true });

  let offersCount = 0;
  let basketsCount = 0;

  for (const offer of merchant.offers) {
    const offerRef = db
      .collection('offers')
      .doc(`${merchant.uid}_${offer.id}`);

    const existingOffer = await offerRef.get();

    if (
      existingOffer.exists &&
      existingOffer.data().demoSeed !== true
    ) {
      throw new Error(
        `L'offre ${offerRef.id} existe et n'est pas identifiée comme seed démo.`
      );
    }

    const existingData = existingOffer.exists
      ? existingOffer.data()
      : {};

    const offerData = {
      ...offer,
      merchantId: merchant.uid,
      merchantUid: merchant.uid,
      merchantName: merchant.businessName,
      businessName: merchant.businessName,
      isAvailable: true,
      available: true,
      status: 'active',
      approvalStatus: 'approved',
      isApproved: true,
      demoSeed: true,
      isDemo: true,
      updatedAt: timestamp,
    };

    if (!existingOffer.exists) {
      offerData.createdAt = timestamp;
    }

    if (existingData.quantity !== undefined) {
      offerData.quantity = existingData.quantity;
    }

    if (existingData.remainingQuantity !== undefined) {
      offerData.remainingQuantity = existingData.remainingQuantity;
    }

    if (existingData.stock !== undefined) {
      offerData.stock = existingData.stock;
    }

    batch.set(offerRef, offerData, { merge: true });
    offersCount++;
  }

  for (const basket of merchant.surpriseBaskets) {
    const basketRef = db
      .collection('surpriseBaskets')
      .doc(`${merchant.uid}_${basket.id}`);

    const existingBasket = await basketRef.get();

    if (
      existingBasket.exists &&
      existingBasket.data().demoSeed !== true
    ) {
      throw new Error(
        `Le panier ${basketRef.id} existe et n'est pas identifié comme seed démo.`
      );
    }

    const existingData = existingBasket.exists
      ? existingBasket.data()
      : {};

    const basketData = {
      ...basket,
      merchantId: merchant.uid,
      merchantUid: merchant.uid,
      merchantName: merchant.businessName,
      businessName: merchant.businessName,
      isAvailable: true,
      available: true,
      status: 'active',
      approvalStatus: 'approved',
      isApproved: true,
      demoSeed: true,
      isDemo: true,
      updatedAt: timestamp,
    };

    if (!existingBasket.exists) {
      basketData.createdAt = timestamp;
    }

    if (existingData.quantity !== undefined) {
      basketData.quantity = existingData.quantity;
    }

    if (existingData.remainingQuantity !== undefined) {
      basketData.remainingQuantity = existingData.remainingQuantity;
    }

    if (existingData.stock !== undefined) {
      basketData.stock = existingData.stock;
    }

    batch.set(basketRef, basketData, { merge: true });
    basketsCount++;
  }

  await batch.commit();

  console.log(` ${merchant.businessName} terminé`);
  console.log(`  Offres : ${offersCount}`);
  console.log(`  Paniers surprises : ${basketsCount}`);

  return {
    businessName: merchant.businessName,
    email: merchant.demoEmail,
    offersCount,
    basketsCount,
  };
}

async function main() {
  console.log('====================================');
  console.log(' CampusSave - Seed Demo');
  console.log('====================================');

  const results = [];

  for (const merchant of DEMO_MERCHANTS) {
    const result = await seedMerchant(merchant);
    results.push(result);
  }

  console.log('\n====================================');
  console.log(' SEED TERMINÉ');
  console.log('====================================');

  let totalOffers = 0;
  let totalBaskets = 0;

  for (const result of results) {
    totalOffers += result.offersCount;
    totalBaskets += result.basketsCount;

    console.log(`\n${result.businessName}`);
    console.log(`Email : ${result.email}`);
    console.log(`Offres : ${result.offersCount}`);
    console.log(`Paniers surprises : ${result.basketsCount}`);
  }

  console.log('\nTotal des offres :', totalOffers);
  console.log('Total des paniers surprises :', totalBaskets);

  console.log('\nIdentifiants de démonstration :');

  for (const merchant of DEMO_MERCHANTS) {
    console.log('\n' + merchant.businessName);
    console.log('Email :', merchant.demoEmail);
    console.log('Mot de passe :', merchant.demoPassword);
  }

  console.log('\nTous les comptes Auth et documents Firestore ont été synchronisés.');
}

main()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('\nErreur pendant le seed :');
    console.error(error);
    process.exit(1);
  });