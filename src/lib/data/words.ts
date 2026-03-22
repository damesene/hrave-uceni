export interface Word {
  en: string;
  cz: string;
  emoji: string;
  ipa?: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  words: Word[];
}

export const FALLBACK_CATEGORIES: Category[] = [
  { id:'unit1', name:'Unit 1 – Škola', icon:'🎒', words:[
    {en:'bag',cz:'taška',emoji:'🎒'},
    {en:'book',cz:'kniha',emoji:'📖'},
    {en:'chair',cz:'židle',emoji:'🪑'},
    {en:'desk',cz:'lavice',emoji:'📝'},
    {en:'pen',cz:'propiska',emoji:'🖊️'},
    {en:'pencil',cz:'tužka',emoji:'✏️'},
    {en:'crayon',cz:'pastelka',emoji:'🖍️'},
    {en:'pencil case',cz:'penál',emoji:'👝'},
    {en:'picture',cz:'obrázek',emoji:'🖼️'},
    {en:'ruler',cz:'pravítko',emoji:'📏'},
  ]},
  { id:'unit2', name:'Unit 2 – Barvy', icon:'🎨', words:[
    {en:'black',cz:'černá',emoji:'⚫'},
    {en:'blue',cz:'modrá',emoji:'🔵'},
    {en:'green',cz:'zelená',emoji:'🟢'},
    {en:'red',cz:'červená',emoji:'🔴'},
    {en:'white',cz:'bílá',emoji:'⚪'},
    {en:'yellow',cz:'žlutá',emoji:'🟡'},
    {en:'brown',cz:'hnědá',emoji:'🟤'},
    {en:'grey',cz:'šedá',emoji:'🩶'},
    {en:'orange',cz:'oranžová',emoji:'🟠'},
    {en:'pink',cz:'růžová',emoji:'🩷'},
    {en:'purple',cz:'fialová',emoji:'🟣'},
  ]},
  { id:'unit3', name:'Unit 3 – Hračky', icon:'🧸', words:[
    {en:'ball',cz:'míč',emoji:'⚽'},
    {en:'bike',cz:'kolo',emoji:'🚲'},
    {en:'doll',cz:'panenka',emoji:'🪆'},
    {en:'kite',cz:'drak',emoji:'🪁'},
    {en:'scooter',cz:'koloběžka',emoji:'🛴'},
    {en:'teddy',cz:'medvídek',emoji:'🧸'},
    {en:'boat',cz:'loď',emoji:'⛵'},
    {en:'helicopter',cz:'helikoptéra',emoji:'🚁'},
    {en:'plane',cz:'letadlo',emoji:'✈️'},
    {en:'train',cz:'vlak',emoji:'🚂'},
  ]},
  { id:'unit4', name:'Unit 4 – Čísla', icon:'🔢', words:[
    {en:'one',cz:'jedna',emoji:'1️⃣'},
    {en:'two',cz:'dva',emoji:'2️⃣'},
    {en:'three',cz:'tři',emoji:'3️⃣'},
    {en:'four',cz:'čtyři',emoji:'4️⃣'},
    {en:'five',cz:'pět',emoji:'5️⃣'},
    {en:'six',cz:'šest',emoji:'6️⃣'},
    {en:'seven',cz:'sedm',emoji:'7️⃣'},
    {en:'eight',cz:'osm',emoji:'8️⃣'},
    {en:'nine',cz:'devět',emoji:'9️⃣'},
    {en:'ten',cz:'deset',emoji:'🔟'},
  ]},
  { id:'unit5', name:'Unit 5 – Lidské tělo', icon:'🧍', words:[
    {en:'arm',cz:'paže',emoji:'💪'},
    {en:'head',cz:'hlava',emoji:'🗣️'},
    {en:'foot',cz:'chodidlo',emoji:'🦶'},
    {en:'nose',cz:'nos',emoji:'👃'},
    {en:'eye',cz:'oko',emoji:'👁️'},
    {en:'mouth',cz:'ústa',emoji:'👄'},
    {en:'ear',cz:'ucho',emoji:'👂'},
    {en:'hand',cz:'ruka',emoji:'✋'},
    {en:'finger',cz:'prst',emoji:'☝️'},
    {en:'leg',cz:'noha',emoji:'🦵'},
  ]},
  { id:'unit6', name:'Unit 6 – Zvířata v ZOO', icon:'🦁', words:[
    {en:'giraffe',cz:'žirafa',emoji:'🦒'},
    {en:'hippo',cz:'hroch',emoji:'🦛'},
    {en:'lion',cz:'lev',emoji:'🦁'},
    {en:'monkey',cz:'opice',emoji:'🐒'},
    {en:'snake',cz:'had',emoji:'🐍'},
    {en:'zebra',cz:'zebra',emoji:'🦓'},
    {en:'bear',cz:'medvěd',emoji:'🐻'},
    {en:'kangaroo',cz:'klokan',emoji:'🦘'},
    {en:'penguin',cz:'tučňák',emoji:'🐧'},
    {en:'tiger',cz:'tygr',emoji:'🐯'},
  ]},
  { id:'unit7', name:'Unit 7 – Rodina a mazlíčci', icon:'👨‍👩‍👧', words:[
    {en:'brother',cz:'bratr',emoji:'👦'},
    {en:'dad',cz:'tatínek',emoji:'👨'},
    {en:'grandma',cz:'babička',emoji:'👵'},
    {en:'grandpa',cz:'dědeček',emoji:'👴'},
    {en:'mum',cz:'maminka',emoji:'👩'},
    {en:'sister',cz:'sestra',emoji:'👧'},
    {en:'bird',cz:'pták',emoji:'🐦'},
    {en:'cat',cz:'kočka',emoji:'🐈'},
    {en:'dog',cz:'pes',emoji:'🐕'},
    {en:'hamster',cz:'křeček',emoji:'🐹'},
  ]},
  { id:'unit8', name:'Unit 8 – Pocity a vlastnosti', icon:'😊', words:[
    {en:'cold',cz:'zima',emoji:'🥶'},
    {en:'happy',cz:'šťastný',emoji:'😊'},
    {en:'hot',cz:'horko',emoji:'🥵'},
    {en:'hungry',cz:'hladový',emoji:'😋'},
    {en:'sad',cz:'smutný',emoji:'😢'},
    {en:'tired',cz:'unavený',emoji:'😴'},
    {en:'fast',cz:'rychlý',emoji:'⚡'},
    {en:'noisy',cz:'hlučný',emoji:'🔊'},
    {en:'quiet',cz:'tichý',emoji:'🤫'},
    {en:'slow',cz:'pomalý',emoji:'🐌'},
  ]},
];

/** Try loading from words.json, fall back to built-in data. */
export async function loadCategories(): Promise<Category[]> {
  try {
    const resp = await fetch('/words.json');
    if (resp.ok) {
      const data = await resp.json();
      if (Array.isArray(data) && data.length > 0) {
        console.log(`📚 Načteno ${data.length} kategorií z words.json`);
        return data as Category[];
      }
    }
  } catch {
    console.log('📚 words.json nenalezen, používám vestavěná data');
  }
  return FALLBACK_CATEGORIES;
}
