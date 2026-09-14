/* Savills Scout MVP — seeded demo dataset.
   All data is synthetic. A deterministic PRNG keeps every demo run identical. */

function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
const RND = mulberry32(20260803);
const pick = arr => arr[Math.floor(RND()*arr.length)];
const rint = (a,b) => a + Math.floor(RND()*(b-a+1));

/* ── Requisitions ─────────────────────────────────────────── */
const REQS = [
  {
    id:'REQ-1024', title:'Property Management Executive', dept:'Property & Facilities Management',
    type:'Evergreen', posted:'2026-07-06', hm:'Michael Ong', ta:'Sarah Lim',
    salary:[3200,4500],
    criteria:[
      {key:'exp',    label:'Experience relevance', weight:30, minYears:3,
        kw:['property management','facilities','building management','estate management','mcst','condominium','township','mixed-use']},
      {key:'skills', label:'Skills match', weight:25,
        req:['tenant relations','budgeting','vendor management','preventive maintenance','fire safety compliance']},
      {key:'quals',  label:'Qualifications & licences', weight:15,
        req:[{n:'Diploma or Degree (Building/RE/FM)', kw:['diploma','degree','bsc','bachelor']},{n:'Fire Safety Manager cert', kw:['fsm','fire safety manager']}]},
      {key:'track',  label:'Track record & tenure', weight:12},
      {key:'salary', label:'Salary alignment', weight:10},
      {key:'avail',  label:'Availability', weight:8}
    ]
  },
  {
    id:'REQ-1031', title:'Senior Leasing Manager, Retail', dept:'Retail Leasing',
    type:'Surge — new mall mandate', posted:'2026-07-20', hm:'Priya Nair', ta:'Sarah Lim',
    salary:[6500,8500],
    criteria:[
      {key:'exp',    label:'Experience relevance', weight:30, minYears:6,
        kw:['retail leasing','mall','shopping centre','tenant mix','leasing strategy','asset management']},
      {key:'skills', label:'Skills match', weight:25,
        req:['lease negotiation','tenant mix planning','budget forecasting','landlord representation','pipeline management']},
      {key:'quals',  label:'Qualifications & licences', weight:15,
        req:[{n:'Degree (RE/Business)', kw:['degree','bsc','bachelor','business']},{n:'CEA licence', kw:['cea','salesperson licence','estate agent']}]},
      {key:'track',  label:'Track record & tenure', weight:12},
      {key:'salary', label:'Salary alignment', weight:10},
      {key:'avail',  label:'Availability', weight:8}
    ]
  }
];

/* ── Name pools (synthetic) ───────────────────────────────── */
const FN = ['Wei Ling','Jun Kai','Mei Xin','Zhi Hao','Hui Min','Kok Wai','Shu Fen','Yong Sheng','Li Ting','Chee Keong',
  'Nurul','Aisyah','Hafiz','Syafiq','Farhana','Iskandar','Priya','Arun','Kavitha','Rajesh','Deepa','Suresh',
  'Daniel','Rachel','Marcus','Vanessa','Bryan','Cheryl','Jonathan','Stephanie','Adrian','Grace','Nicholas','Amanda'];
const LN = ['Tan','Lim','Lee','Ng','Wong','Chua','Goh','Ong','Teo','Koh','Chen','Low','Ho','Yeo','Sim','Chan',
  'Rahman','Ibrahim','Hassan','Salleh','Menon','Pillai','Nathan','Krishnan','s/o Maniam','Kaur','Fernandez','D’Cruz'];
const SOURCES = ['CareerSite','LinkedIn','Jobstreet','SEEK','MyCareersFuture','Email'];

/* role archetypes per requisition: strong / adjacent / weak */
const ARCH = {
  'REQ-1024':{
    strong:{titles:['Property Executive','Property Management Executive','Building Executive','Estate Executive'],
      companies:['Knight Frank Property Asia','CBRE Property Management','JLL Integrated Facilities','Colliers PM','Smart Property Services','CapitaLand Estates'],
      domains:['property management','condominium','mcst','estate management'],
      skills:['tenant relations','budgeting','vendor management','preventive maintenance','fire safety compliance','mcst council liaison','defect management','contract admin'],
      quals:['Diploma in Building & Real Estate','Degree in Estate Management','Fire Safety Manager (FSM) certified','Diploma in Facilities Management'],
      years:[3,9]},
    adjacent:{titles:['Facilities Coordinator','Building Supervisor','Estate Officer','FM Technician Lead','Condo Manager (Asst)'],
      companies:['ISS Facility Services','UEMS Solutions','Certis Integrated','Savills Guardian','Absolute Maintenance','C&W Services'],
      domains:['facilities','building management'],
      skills:['vendor management','preventive maintenance','helpdesk operations','work order systems','tenant relations'],
      quals:['Diploma in Facilities Management','NITEC in Facility Systems','WSQ Building Maintenance'],
      years:[2,6]},
    weak:{titles:['Retail Associate','Customer Service Officer','Admin Executive','Logistics Coordinator','Sales Executive'],
      companies:['BestMart Retail','TeleServe SG','OfficePro Services','SwiftFreight','HomeStyle Furnishing'],
      domains:['customer service','administration'],
      skills:['customer service','data entry','scheduling','microsoft office'],
      quals:['GCE O-Levels','Diploma in Business Studies'],
      years:[1,5]}
  },
  'REQ-1031':{
    strong:{titles:['Leasing Manager','Senior Leasing Executive','Retail Leasing Manager','Asst. Leasing Manager'],
      companies:['Frasers Property Retail','CapitaLand Malls','Lendlease Retail','Far East Malls','AsiaMalls Management','Mercatus Co-op'],
      domains:['retail leasing','mall','tenant mix'],
      skills:['lease negotiation','tenant mix planning','budget forecasting','landlord representation','pipeline management','tenant relations','fitout coordination'],
      quals:['Degree in Real Estate (NUS)','CEA Salesperson Licence','Degree in Business Administration'],
      years:[6,14]},
    adjacent:{titles:['Commercial Leasing Executive','Office Leasing Consultant','Retail Operations Manager','Business Development Manager'],
      companies:['OfficeHub Advisors','PrimeSpace Realty','Metro Retail Ops','GrowthPartners BD'],
      domains:['office leasing','retail operations'],
      skills:['lease negotiation','client management','budget forecasting','sales'],
      quals:['Degree in Business Administration','CEA Salesperson Licence'],
      years:[4,9]},
    weak:{titles:['Property Agent (Residential)','Marketing Executive','Relationship Manager'],
      companies:['HomeFinders Realty','BrandLift Agency','TrustBank SG'],
      domains:['residential sales','marketing'],
      skills:['sales','client management','social media'],
      quals:['CEA Salesperson Licence','Diploma in Marketing'],
      years:[2,7]}
  }
};

/* ── handcrafted stars for the demo narrative ─────────────── */
const STARS = [
  {req:'REQ-1024', name:'Cheryl Tan Hui Ping', src:'LinkedIn', dup:'Jobstreet',
   title:'Property Management Executive', company:'CBRE Property Management', years:5.5,
   domains:['property management','mcst','condominium'],
   skills:['tenant relations','budgeting','vendor management','preventive maintenance','fire safety compliance','mcst council liaison','defect management'],
   quals:['Degree in Estate Management','Fire Safety Manager (FSM) certified'],
   expect:4200, notice:'1 month',
   blurb:'Managed a 612-unit mixed-use development; ran S$2.1m sinking-fund budget; chaired vendor reviews across 14 term contracts.'},
  {req:'REQ-1024', name:'Hafiz Bin Rahman', src:'MyCareersFuture', dup:null,
   title:'Building Executive', company:'JLL Integrated Facilities', years:4,
   domains:['building management','estate management','facilities'],
   skills:['tenant relations','vendor management','preventive maintenance','fire safety compliance','work order systems'],
   quals:['Diploma in Building & Real Estate','Fire Safety Manager (FSM) certified'],
   expect:3600, notice:'Immediate',
   blurb:'Led preventive-maintenance programme across 3 commercial towers; cut reactive work orders 28% in 18 months.'},
  {req:'REQ-1024', name:'Kavitha Menon', src:'CareerSite', dup:'SEEK',
   title:'Estate Executive', company:'CapitaLand Estates', years:6,
   domains:['estate management','township','property management'],
   skills:['tenant relations','budgeting','vendor management','contract admin','defect management'],
   quals:['Degree in Estate Management'],
   expect:4400, notice:'2 months',
   blurb:'Oversaw estate operations for a 1,100-unit township; managed AGM cycles and MCST transition for two new developments.'}
];

/* ── generator ────────────────────────────────────────────── */
let CID = 100;
function genCand(reqId, bucket, forced){
  const a = ARCH[reqId][bucket];
  const name = forced?.name || `${pick(FN)} ${pick(LN)}`;
  const years = forced?.years ?? (rint(a.years[0]*2, a.years[1]*2)/2);
  const nSk = forced?.skills || (()=>{const s=[...a.skills];const out=[];const n=rint(Math.max(2,s.length-4),s.length);for(let i=0;i<n;i++)out.push(s.splice(Math.floor(RND()*s.length),1)[0]);return out;})();
  const req = REQS.find(r=>r.id===reqId);
  const email = name.toLowerCase().replace(/[^a-z ]/g,'').trim().replace(/ +/g,'.')+rint(1,99)+'@mail.example';
  const expect = forced?.expect ?? (RND()<0.28 ? null : Math.round((req.salary[0]*(0.8+RND()*0.65))/100)*100);
  const c = {
    id:'C'+(CID++), reqId, name, email,
    phone:'9'+rint(100,999)+' '+rint(1000,9999),
    source: forced?.src || pick(SOURCES),
    applied: `2026-07-${String(rint(7,29)).padStart(2,'0')}`,
    title: forced?.title || pick(a.titles),
    company: forced?.company || pick(a.companies),
    years, domains: forced?.domains || a.domains,
    skills: nSk,
    quals: forced?.quals || [pick(a.quals)].concat(RND()<0.35?[pick(a.quals)]:[]).filter((v,i,s)=>s.indexOf(v)===i),
    expect,
    notice: forced?.notice ?? pick(['Immediate','2 weeks','1 month','1 month','2 months','3 months', null]),
    jobs: rint(1, Math.max(2,Math.round(years/2))),
    blurb: forced?.blurb || null,
    stage:'Applied', decision:null, benched:false,
    docs:null, interview:null, feedback:null, withdrawn:false,
    /* Monitoring-only attributes. Held in a sealed store, never passed to the
       scoring model. Used solely for aggregate fair-hiring monitoring. */
    attrs:{ gender: RND()<0.5?'Female':'Male', ageBand: pick(['21–30','31–40','31–40','41–50','51+']),
            residency: pick(['Citizen','Citizen','Citizen','PR','Pass holder']) }
  };
  return c;
}

function buildDataset(){
  const cands = [];
  // stars first (with cross-portal duplicates)
  STARS.forEach(s=>{
    const c = genCand(s.req,'strong',s); cands.push(c);
    if(s.dup){ const d = {...c, id:'C'+(CID++), source:s.dup, applied:'2026-07-'+String(rint(8,28)).padStart(2,'0')}; cands.push(d); }
  });
  // REQ-1024: 12 strong, 14 adjacent, 12 weak (+2 dup pairs)
  for(let i=0;i<12;i++) cands.push(genCand('REQ-1024','strong'));
  for(let i=0;i<14;i++) cands.push(genCand('REQ-1024','adjacent'));
  for(let i=0;i<12;i++) cands.push(genCand('REQ-1024','weak'));
  // REQ-1031: 6 strong, 7 adjacent, 5 weak
  for(let i=0;i<6;i++) cands.push(genCand('REQ-1031','strong'));
  for(let i=0;i<7;i++) cands.push(genCand('REQ-1031','adjacent'));
  for(let i=0;i<5;i++) cands.push(genCand('REQ-1031','weak'));
  // extra duplicate pairs (same person, two portals)
  [4, 9].forEach(ix=>{
    const base = cands.filter(c=>c.reqId==='REQ-1024')[ix+6];
    if(base){ const d={...base, id:'C'+(CID++), source: base.source==='SEEK'?'LinkedIn':'SEEK', applied:'2026-07-'+String(rint(9,29)).padStart(2,'0')}; cands.push(d); }
  });
  return cands;
}

const APPLICATIONS = buildDataset();

/* Bench — past strong candidates from earlier exercises */
const BENCH = [
  {name:'Jonathan Yeo', title:'Property Executive', company:'Colliers PM', years:4.5, tags:['property management','tenant relations','FSM certified'], from:'Property Mgmt Exec — Mar 2026', note:'Runner-up; strong on budgeting. Declined offer timing, open from Q4.'},
  {name:'Farhana Binte Salleh', title:'Building Executive', company:'C&W Services', years:3.5, tags:['facilities','preventive maintenance','vendor management'], from:'Building Exec — Jan 2026', note:'Excellent interview scores; role was filled internally.'},
  {name:'Deepa Krishnan', title:'Leasing Executive', company:'AsiaMalls', years:5, tags:['retail leasing','tenant mix','CEA licence'], from:'Leasing Exec — May 2026', note:'Strong tenant-mix casework; asked to be considered for senior openings.'},
  {name:'Marcus Chan', title:'Estate Officer', company:'Savills Guardian', years:6, tags:['estate management','MCST','contract admin'], from:'Estate Exec — Nov 2025', note:'Internal-transfer candidate; keen on PM track.'},
  {name:'Aisyah Rahim', title:'Asst. Leasing Manager', company:'Far East Malls', years:7, tags:['retail leasing','lease negotiation','budget forecasting'], from:'Leasing Mgr — Feb 2026', note:'2nd place of 4 finalists; salary gap S$800 at the time.'}
];

/* Document checklist template */
const DOC_TEMPLATE = ['NRIC / work pass', 'Educational certificates', 'Professional licences (FSM / CEA)', 'Reference contacts (2)', 'Bank details for payroll'];

/* Seed audit log */
const AUDIT_SEED = [
  ['2026-07-06 09:14','HRIQ Sync','Requisition imported','REQ-1024 Property Management Executive assigned to Sarah Lim'],
  ['2026-07-06 09:14','Scout','TA notified','Assignment notification sent to Sarah Lim'],
  ['2026-07-06 11:02','Scout','Job posted','REQ-1024 published to CareerSite, LinkedIn, Jobstreet, SEEK, MyCareersFuture'],
  ['2026-07-20 08:40','HRIQ Sync','Requisition imported','REQ-1031 Senior Leasing Manager, Retail assigned to Sarah Lim'],
  ['2026-07-28 17:25','Scout','Batch ingestion','19 new applications consolidated across 5 channels'],
  ['2026-08-01 08:00','Scout','Digest sent','Weekly hiring status digest sent to Michael Ong, Priya Nair']
];
