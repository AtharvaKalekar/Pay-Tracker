import express from 'express';
import Payment from '../models/payment.model.js';
import Department from '../models/department.model.js';
import Vendor from '../models/vendor.model.js';
import Revenue from '../models/revenue.model.js';

const router = express.Router();

function rand(min, max){ return Math.floor(Math.random()*(max-min+1))+min; }
function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }

const departments = [
  { name:'HR', budget: 500000 },
  { name:'IT', budget: 1200000 },
  { name:'Operations', budget: 800000 },
  { name:'Finance', budget: 600000 },
  { name:'Marketing', budget: 900000 },
];

const vendors = [
  { name:'Acme Supplies', type:'supplier' },
  { name:'CloudySoft', type:'software' },
  { name:'PowerGrid', type:'utility' },
  { name:'FixIt Co', type:'maintenance' },
  { name:'AdBoost', type:'marketing' },
];

const salaryNames = ['Staff Payroll', 'Contractor Payroll'];

function mkDateWithinMonths(monthsBack=3){
  const now = new Date();
  const d = new Date(now);
  d.setMonth(now.getMonth() - rand(0, monthsBack));
  d.setDate(rand(1, 28));
  return d;
}

router.post('/seed', async (req, res) => {
  try {
    if (process.env.ENABLE_SEED !== '1') {
      return res.status(403).json({ error: 'Seeding disabled. Set ENABLE_SEED=1 to allow.' });
    }

    // Upsert departments
    for (const dep of departments){
      await Department.updateOne({ name: dep.name }, { $set: dep }, { upsert: true });
    }

    // Upsert vendors
    for (const v of vendors){
      await Vendor.updateOne({ name: v.name }, { $set: v }, { upsert: true });
    }

    const depNames = departments.map(d=>d.name);
    const venNames = vendors.map(v=>v.name);

    // Seed revenues (8 entries)
    const revDocs = [];
    for(let i=0;i<8;i++){
      revDocs.push({ date: mkDateWithinMonths(5), amount: rand(200000, 700000), source: pick(['Sales','Services','Other']) });
    }
    await Revenue.insertMany(revDocs, { ordered:false }).catch(()=>{});

    // Seed payments (mix of types)
    const payments = [];
    const baseId = Date.now();
    for(let i=0;i<25;i++){
      const type = pick(['salary','vendor','utility','marketing']);
      const amount = type==='salary' ? rand(50000,200000) : type==='utility' ? rand(2000,20000) : type==='marketing' ? rand(10000,80000) : rand(3000,60000);
      let description = '';
      let vendor = pick(venNames);
      if(type==='salary'){ description = pick(salaryNames); vendor = 'Payroll'; }
      if(type==='utility'){ description = 'electricity and internet charges'; }
      if(type==='marketing'){ description = 'marketing campaign ads'; }
      const categoryFallback = description || vendor;
      payments.push({
        paymentId: `seed-${baseId}-${i}`,
        amount,
        date: mkDateWithinMonths(5),
        category: undefined, // will be inferred in route normally, but we set a reasonable placeholder here
        department: pick(depNames),
        vendor,
        priority: pick([1,2,3]),
        status: pick(['pending','processed']),
        type,
        isRecurring: type==='salary',
        recurrenceRule: type==='salary' ? 'monthly' : undefined,
        notes: description,
      });
    }

    // Insert via model (bypass route to avoid double Firestore writes)
    const created = await Payment.insertMany(payments.map(p => ({
      ...p,
      category: p.category || (p.type==='salary' ? 'Payroll' : p.type==='utility' ? 'Utilities' : p.type==='marketing' ? 'Business Development' : 'Operations')
    })), { ordered:false }).catch(()=>[]);

    res.json({ ok:true, inserted: created?.length || 0 });
  } catch (e) {
    console.error('Seed error', e);
    res.status(500).json({ error: 'Seed failed', detail: e?.message || e });
  }
});

export default router;
