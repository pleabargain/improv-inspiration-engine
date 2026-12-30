// Build src/data/people.js and download a photo for each person from Wikipedia.
// Run with: node scripts/fetch-people.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const UA = 'SokkyoWebClone/1.0 (https://example.com; demo build)';

const PEOPLE = [
  // ---------- Arab: famous ----------
  { slug: 'mohamed-salah', name: 'Mo Salah', wiki: 'Mohamed Salah', region: 'Arab', type: 'famous',
    why: 'Famous for his goal scoring for Liverpool and the Egypt national team.' },
  { slug: 'umm-kulthum', name: 'Umm Kulthum', wiki: 'Umm Kulthum', region: 'Arab', type: 'famous',
    why: "Famous for her powerful voice. People called her 'the Star of the East'." },
  { slug: 'omar-sharif', name: 'Omar Sharif', wiki: 'Omar Sharif', region: 'Arab', type: 'famous',
    why: 'Famous for starring in Lawrence of Arabia and Doctor Zhivago.' },
  { slug: 'khalil-gibran', name: 'Khalil Gibran', wiki: 'Kahlil Gibran', region: 'Arab', type: 'famous',
    why: 'Famous for writing The Prophet, one of the best-selling books in history.' },
  { slug: 'fairuz', name: 'Fairuz', wiki: 'Fairuz', region: 'Arab', type: 'famous',
    why: "Famous for her songs and her voice. People called her 'the Jewel of Lebanon'." },

  // ---------- Arab: infamous ----------
  { slug: 'saddam-hussein', name: 'Saddam Hussein', wiki: 'Saddam Hussein', region: 'Arab', type: 'infamous',
    why: 'Infamous for his brutal rule of Iraq and the wars he started.' },
  { slug: 'osama-bin-laden', name: 'Osama bin Laden', wiki: 'Osama bin Laden', region: 'Arab', type: 'infamous',
    why: 'Infamous for planning the 11 September 2001 attacks in the USA.' },
  { slug: 'bashar-al-assad', name: 'Bashar al-Assad', wiki: 'Bashar al-Assad', region: 'Arab', type: 'infamous',
    why: 'Infamous for his violent crackdown in the Syrian civil war.' },
  { slug: 'abu-bakr-al-baghdadi', name: 'Abu Bakr al-Baghdadi', wiki: 'Abu Bakr al-Baghdadi', region: 'Arab', type: 'infamous',
    why: 'Infamous for leading ISIS, a violent terrorist group.' },
  { slug: 'omar-al-bashir', name: 'Omar al-Bashir', wiki: 'Omar al-Bashir', region: 'Arab', type: 'infamous',
    why: 'Infamous for his rule of Sudan and the war crimes in Darfur.' },

  // ---------- Indian: famous ----------
  { slug: 'mahatma-gandhi', name: 'Mahatma Gandhi', wiki: 'Mahatma Gandhi', region: 'Indian', type: 'famous',
    why: 'Famous for leading India to independence with non-violent protest.' },
  { slug: 'sachin-tendulkar', name: 'Sachin Tendulkar', wiki: 'Sachin Tendulkar', region: 'Indian', type: 'famous',
    why: 'Famous for his record-breaking runs in cricket.' },
  { slug: 'shah-rukh-khan', name: 'Shah Rukh Khan', wiki: 'Shah Rukh Khan', region: 'Indian', type: 'famous',
    why: "Famous for his Bollywood films. People call him 'King Khan'." },
  { slug: 'ar-rahman', name: 'A. R. Rahman', wiki: 'A. R. Rahman', region: 'Indian', type: 'famous',
    why: 'Famous for his film music and the score of Slumdog Millionaire.' },
  { slug: 'priyanka-chopra', name: 'Priyanka Chopra', wiki: 'Priyanka Chopra', region: 'Indian', type: 'famous',
    why: 'Famous for her Bollywood films and the TV series Quantico.' },

  // ---------- Indian: infamous ----------
  { slug: 'dawood-ibrahim', name: 'Dawood Ibrahim', wiki: 'Dawood Ibrahim', region: 'Indian', type: 'infamous',
    why: 'Infamous for running a crime syndicate and the 1993 Mumbai bombings.' },
  { slug: 'veerappan', name: 'Veerappan', wiki: 'Veerappan', region: 'Indian', type: 'infamous',
    why: 'Infamous for poaching elephants and smuggling sandalwood in southern India.' },
  { slug: 'vijay-mallya', name: 'Vijay Mallya', wiki: 'Vijay Mallya', region: 'Indian', type: 'infamous',
    why: 'Infamous for unpaid bank loans and for fleeing to the UK.' },
  { slug: 'charles-sobhraj', name: 'Charles Sobhraj', wiki: 'Charles Sobhraj', region: 'Indian', type: 'infamous',
    why: "Infamous for a string of murders across Asia. People called him 'The Serpent'." },
  { slug: 'ram-rahim-singh', name: 'Ram Rahim Singh', wiki: 'Ram Rahim Singh', region: 'Indian', type: 'infamous',
    why: 'Infamous for his cult and his conviction for rape and murder.' },

  // ---------- American: famous ----------
  { slug: 'abraham-lincoln', name: 'Abraham Lincoln', wiki: 'Abraham Lincoln', region: 'American', type: 'famous',
    why: 'Famous for leading the USA in the Civil War and ending slavery.' },
  { slug: 'marilyn-monroe', name: 'Marilyn Monroe', wiki: 'Marilyn Monroe', region: 'American', type: 'famous',
    why: 'Famous for her film roles and her image as a Hollywood star.' },
  { slug: 'michael-jordan', name: 'Michael Jordan', wiki: 'Michael Jordan', region: 'American', type: 'famous',
    why: 'Famous for his six NBA titles with the Chicago Bulls.' },
  { slug: 'oprah-winfrey', name: 'Oprah Winfrey', wiki: 'Oprah Winfrey', region: 'American', type: 'famous',
    why: 'Famous for her talk show, one of the most watched in the world.' },
  { slug: 'barack-obama', name: 'Barack Obama', wiki: 'Barack Obama', region: 'American', type: 'famous',
    why: 'Famous for being the first Black president of the USA.' },

  // ---------- American: infamous ----------
  { slug: 'ted-bundy', name: 'Ted Bundy', wiki: 'Ted Bundy', region: 'American', type: 'infamous',
    why: 'Infamous for a series of murders of young women in the 1970s.' },
  { slug: 'jeffrey-dahmer', name: 'Jeffrey Dahmer', wiki: 'Jeffrey Dahmer', region: 'American', type: 'infamous',
    why: 'Infamous for the murder and dismemberment of 17 men and boys.' },
  { slug: 'al-capone', name: 'Al Capone', wiki: 'Al Capone', region: 'American', type: 'infamous',
    why: 'Infamous for running a Chicago crime gang during Prohibition.' },
  { slug: 'bernie-madoff', name: 'Bernie Madoff', wiki: 'Bernie Madoff', region: 'American', type: 'infamous',
    why: 'Infamous for the largest Ponzi scheme in history.' },
  { slug: 'charles-manson', name: 'Charles Manson', wiki: 'Charles Manson', region: 'American', type: 'infamous',
    why: 'Infamous for the cult murders in Los Angeles in 1969.' },

  // ---------- British: famous ----------
  { slug: 'william-shakespeare', name: 'William Shakespeare', wiki: 'William Shakespeare', region: 'British', type: 'famous',
    why: 'Famous for his plays, such as Hamlet and Romeo and Juliet.' },
  { slug: 'queen-elizabeth-ii', name: 'Queen Elizabeth II', wiki: 'Elizabeth II', region: 'British', type: 'famous',
    why: 'Famous for her 70 years as Queen of the United Kingdom.' },
  { slug: 'david-beckham', name: 'David Beckham', wiki: 'David Beckham', region: 'British', type: 'famous',
    why: 'Famous for his football career and his free kicks.' },
  { slug: 'adele', name: 'Adele', wiki: 'Adele', region: 'British', type: 'famous',
    why: "Famous for her powerful voice and hit songs like 'Hello'." },
  { slug: 'stephen-hawking', name: 'Stephen Hawking', wiki: 'Stephen Hawking', region: 'British', type: 'famous',
    why: 'Famous for his work on black holes and the book A Brief History of Time.' },

  // ---------- British: infamous ----------
  { slug: 'jimmy-savile', name: 'Jimmy Savile', wiki: 'Jimmy Savile', region: 'British', type: 'infamous',
    why: 'Infamous for decades of sexual abuse, revealed after his death.' },
  { slug: 'myra-hindley', name: 'Myra Hindley', wiki: 'Myra Hindley', region: 'British', type: 'infamous',
    why: 'Infamous for the Moors murders in the 1960s.' },
  { slug: 'harold-shipman', name: 'Harold Shipman', wiki: 'Harold Shipman', region: 'British', type: 'infamous',
    why: 'Infamous for killing many of his patients. He was a doctor.' },
  { slug: 'guy-fawkes', name: 'Guy Fawkes', wiki: 'Guy Fawkes', region: 'British', type: 'infamous',
    why: 'Infamous for the Gunpowder Plot to blow up Parliament in 1605.' },
  { slug: 'robert-maxwell', name: 'Robert Maxwell', wiki: 'Robert Maxwell', region: 'British', type: 'infamous',
    why: "Infamous for taking millions from his company's pension funds." },
];

const OUT_DIR = path.resolve('public/assets/people');
const DATA_FILE = path.resolve('src/data/people.js');

async function searchTitle(query) {
  const url = `https://en.wikipedia.org/w/rest.php/v1/search/page?q=${encodeURIComponent(query)}&limit=1`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) return null;
  const data = await res.json();
  return data.pages && data.pages[0] ? data.pages[0].key : null;
}

async function getSummary(title) {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}?redirect=true`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) return null;
  return res.json();
}

const extFromType = (type) => {
  if (type.includes('png')) return 'png';
  if (type.includes('webp')) return 'webp';
  return 'jpg';
};

await mkdir(OUT_DIR, { recursive: true });

const out = [];
let failed = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

for (const p of PEOPLE) {
  await sleep(250);
  let summary = await getSummary(p.wiki);
  if (!summary || !summary.thumbnail) {
    const found = await searchTitle(`${p.name} ${p.region === 'British' ? 'United Kingdom' : ''}`.trim());
    if (found) summary = await getSummary(found);
  }
  if (!summary || !summary.thumbnail) {
    console.error('NO SUMMARY/THUMB', p.slug);
    failed += 1;
    continue;
  }

  const base = summary.thumbnail.source.split('?')[0];
  const large = base.replace(/\/\d+px-/, '/500px-');
  let saved = false;
  for (const url of [large, base]) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!res.ok) continue;
    const type = res.headers.get('content-type') || '';
    if (!type.startsWith('image/')) continue;
    const ext = extFromType(type);
    const file = `${p.slug}.${ext}`;
    const buf = Buffer.from(await res.arrayBuffer());
    await writeFile(path.join(OUT_DIR, file), buf);
    out.push({
      slug: p.slug,
      name: p.name,
      region: p.region,
      type: p.type,
      why: p.why,
      photo: `/assets/people/${file}`,
      wiki: summary.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(p.wiki)}`,
      wikiTitle: summary.title,
    });
    saved = true;
    break;
  }
  if (!saved) {
    console.error('DOWNLOAD FAILED', p.slug, base);
    failed += 1;
  } else {
    console.log('ok', p.slug);
  }
}

const body = `// People for the Famous category. Photos come from Wikipedia.
// famous and infamous counts are equal: ${out.filter((p) => p.type === 'famous').length} famous, ${out.filter((p) => p.type === 'infamous').length} infamous.
export const PEOPLE = ${JSON.stringify(out, null, 2)};
`;
await writeFile(DATA_FILE, body);
console.log(`wrote ${out.length} people, failed ${failed}`);
