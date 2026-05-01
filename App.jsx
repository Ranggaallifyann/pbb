import React, { useState, useMemo } from 'react';
import { 
  User, 
  MapPin, 
  Calculator, 
  Send, 
  AlertCircle, 
  CheckCircle2, 
  Trash2 
} from 'lucide-react';

const SPECS = [
  "COL", "JB", "JK", "BF", "XL", "SPK", "SP", "SPH", "CL", "CLF", "MH", "PHR", "MHR"
];

const PRICES = {
  rajungan: {
    COL: 780000, JB: 780000, JK: 530000, BF: 530000, XL: 530000,
    SPK: 530000, SP: 60000, SPH: 50000, CL: 25000, CLF: 30000,
    MH: 3000, PHR: 70000, MHR: 40000
  },
  kepiting: {
    COL: 295000, JB: 295000, JK: 295000, BF: 295000, XL: 295000,
    SPK: 295000, SP: 245000, SPH: 245000, CL: 205000, CLF: 205000,
    MH: 3000, PHR: 70000, MHR: 40000
  }
};

const SUBSIDY_RATE = 250000;

export default function App() {
  // States
  const [supplier, setSupplier] = useState({ name: '', location: '' });
  const [mode, setMode] = useState('rajungan'); // rajungan | kepiting
  const [sourceWeights, setSourceWeights] = useState({});
  const [breakdowns, setBreakdowns] = useState({}); // { sourceSpec: { targetSpec: percentage } }

  // Handlers
  const handleModeChange = (newMode) => {
    setMode(newMode);
    setSourceWeights({});
    setBreakdowns({});
  };

  const updateSourceWeight = (spec, value) => {
    const val = value === '' ? 0 : parseFloat(value);
    setSourceWeights(prev => ({ ...prev, [spec]: val }));
    
    // Auto-init breakdown 100% to self
    if (val > 0 && !breakdowns[spec]) {
      const initial = {};
      SPECS.forEach(s => initial[s] = (s === spec ? 100 : 0));
      setBreakdowns(prev => ({ ...prev, [spec]: initial }));
    }
  };

  const updateBreakdownPercent = (sourceSpec, targetSpec, value) => {
    const val = value === '' ? 0 : parseFloat(value);
    setBreakdowns(prev => ({
      ...prev,
      [sourceSpec]: { ...prev[sourceSpec], [targetSpec]: val }
    }));
  };

  // Calculations
  const results = useMemo(() => {
    const finalKg = {};
    SPECS.forEach(s => finalKg[s] = 0);

    Object.keys(sourceWeights).forEach(sourceSpec => {
      const weight = sourceWeights[sourceSpec];
      if (weight > 0 && breakdowns[sourceSpec]) {
        SPECS.forEach(targetSpec => {
          const percent = breakdowns[sourceSpec][targetSpec] || 0;
          finalKg[targetSpec] += weight * (percent / 100);
        });
      }
    });

    let totalQty = 0;
    let totalFresh = 0;
    const tableData = SPECS.map(spec => {
      const kg = finalKg[spec];
      const price = PRICES[mode][spec];
      const total = kg * price;
      totalQty += kg;
      totalFresh += total;
      return { spec, kg, price, total };
    });

    let subsidi = 0;
    if (mode === 'rajungan') {
      const kgSubsidized = tableData
        .filter(item => item.spec !== 'PHR' && item.spec !== 'MHR')
        .reduce((sum, item) => sum + item.kg, 0);
      subsidi = kgSubsidized * SUBSIDY_RATE;
    }

    const totalNota = totalFresh + subsidi;
    const tn = totalQty > 0 ? totalNota / totalQty : 0;

    return { tableData, totalQty, totalFresh, subsidi, totalNota, tn };
  }, [mode, sourceWeights, breakdowns]);

  const getBreakdownTotal = (sourceSpec) => {
    if (!breakdowns[sourceSpec]) return 0;
    return Object.values(breakdowns[sourceSpec]).reduce((a, b) => a + (b || 0), 0);
  };

  const formatCurrency = (num) => new Intl.NumberFormat('id-ID').format(Math.round(num));

  // WhatsApp Logic
  const sendToWA = () => {
    let message = `*LAPORAN VONIS PEMBELIAN ${mode.toUpperCase()}*\n`;
    message += `Supplier: ${supplier.name || '-'}\n`;
    message += `Lokasi: ${supplier.location || '-'}\n\n`;
    
    message += `----------------------------------\n\n`;
    message += `*BERAT SUMBER:*\n`;
    Object.entries(sourceWeights).forEach(([spec, weight]) => {
      if (weight > 0) message += `- ${spec}: ${weight.toFixed(2)} kg\n`;
    });
    
    message += `\n----------------------------------\n\n`;
    message += `*DETAIL VONIS:*\n\n`;
    Object.entries(sourceWeights).forEach(([sourceSpec, weight]) => {
      if (weight > 0 && breakdowns[sourceSpec]) {
        message += `${sourceSpec} (${weight.toFixed(2)} kg)\n`;
        SPECS.forEach(targetSpec => {
          const pct = breakdowns[sourceSpec][targetSpec] || 0;
          if (pct > 0) {
            const kg = weight * (pct / 100);
            message += `- ${targetSpec} ${pct}% → ${kg.toFixed(2)} kg\n`;
          }
        });
        message += `\n`;
      }
    });

    message += `----------------------------------\n\n`;
    message += `*HASIL AKHIR:*\n`;
    results.tableData.forEach(item => {
      if (item.kg > 0) {
        message += `${item.spec}: ${item.kg.toFixed(2)} kg @Rp${formatCurrency(item.price)}\n`;
      }
    });

    message += `\n----------------------------------\n\n`;
    message += `Total Qty: ${results.totalQty.toFixed(2)} kg\n`;
    message += `Total Fresh: Rp ${formatCurrency(results.totalFresh)}\n`;
    if (mode === 'rajungan') {
      message += `Subsidi: Rp ${formatCurrency(results.subsidi)}\n`;
    }
    message += `*Total Nota: Rp ${formatCurrency(results.totalNota)}*\n`;
    message += `*TN/Kg: Rp ${formatCurrency(results.tn)}*`;

    const url = `https://wa.me/6285880002910?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="min-h-screen bg-white text-slate-800 font-sans selection:bg-slate-100">
      <div className="max-w-2xl mx-auto px-4 py-8 pb-32">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-10 border-b border-gray-100 pb-6">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900">VONIS PBB</h1>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Field Purchasing Tool</p>
          </div>
          <button 
            onClick={() => window.location.reload()}
            className="p-3 text-slate-300 hover:text-red-500 transition-colors active:scale-90"
          >
            <Trash2 size={20} />
          </button>
        </div>

        {/* Step 1: Supplier Data */}
        <section className="mb-10 space-y-4">
          <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">1. Data Supplier</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={16} />
              <input
                type="text"
                placeholder="Nama Supplier"
                value={supplier.name}
                onChange={(e) => setSupplier({ ...supplier, name: e.target.value })}
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-gray-200 rounded-xl focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 transition-all text-sm font-medium"
              />
            </div>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={16} />
              <input
                type="text"
                placeholder="Lokasi"
                value={supplier.location}
                onChange={(e) => setSupplier({ ...supplier, location: e.target.value })}
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-gray-200 rounded-xl focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 transition-all text-sm font-medium"
              />
            </div>
          </div>
        </section>

        {/* Step 2: Mode Select */}
        <section className="mb-10">
          <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">2. Pilih Komoditas</h2>
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => handleModeChange('rajungan')}
              className={`relative overflow-hidden group p-4 rounded-2xl border transition-all duration-300 ${
                mode === 'rajungan' 
                ? 'bg-black text-white border-black scale-[1.02] shadow-xl shadow-slate-200' 
                : 'bg-white text-slate-400 border-gray-200 opacity-60 hover:opacity-100'
              }`}
            >
              <div className="flex flex-col items-center gap-2 relative z-10">
                <span className={`text-3xl transition-transform duration-500 ${mode === 'rajungan' ? 'scale-110 animate-pulse' : ''}`}>🦀</span>
                <span className="text-xs font-black tracking-widest uppercase">Rajungan</span>
              </div>
            </button>
            <button
              onClick={() => handleModeChange('kepiting')}
              className={`relative overflow-hidden group p-4 rounded-2xl border transition-all duration-300 ${
                mode === 'kepiting' 
                ? 'bg-black text-white border-black scale-[1.02] shadow-xl shadow-slate-200' 
                : 'bg-white text-slate-400 border-gray-200 opacity-60 hover:opacity-100'
              }`}
            >
              <div className="flex flex-col items-center gap-2 relative z-10">
                <span className={`text-3xl transition-transform duration-500 ${mode === 'kepiting' ? 'scale-110 animate-pulse' : ''}`}>🦀</span>
                <span className="text-xs font-black tracking-widest uppercase">Kepiting</span>
              </div>
            </button>
          </div>
        </section>

        {/* Step 3: Berat Sumber */}
        <section className="mb-10">
          <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">3. Berat Sumber (kg)</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {SPECS.map(spec => (
              <div key={spec} className="group border border-gray-200 rounded-xl p-3 flex flex-col hover:border-slate-900 transition-colors">
                <label className="text-[10px] font-black text-slate-400 uppercase mb-1">{spec}</label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={sourceWeights[spec] || ''}
                  onChange={(e) => updateSourceWeight(spec, e.target.value)}
                  className="bg-transparent focus:outline-none font-mono font-bold text-slate-900"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Step 4: Vonis Breakdown */}
        {Object.entries(sourceWeights).some(([_, w]) => w > 0) && (
          <section className="mb-10 space-y-8">
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">4. Breakdown Vonis</h2>
            {SPECS.map(sourceSpec => {
              const weight = sourceWeights[sourceSpec];
              if (!weight || weight <= 0) return null;

              const totalPercent = getBreakdownTotal(sourceSpec);
              const remaining = 100 - totalPercent;
              const isInvalid = Math.abs(remaining) > 0.01;

              return (
                <div key={sourceSpec} className="border border-gray-200 rounded-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300">
                  <div className={`p-4 flex justify-between items-center ${isInvalid ? 'bg-slate-50' : 'bg-green-50'}`}>
                    <div>
                      <h3 className="text-sm font-black text-slate-900">{sourceSpec} <span className="mx-2 text-slate-300">/</span> {weight.toFixed(2)} kg</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-black uppercase tracking-tighter ${isInvalid ? 'text-orange-500' : 'text-green-600'}`}>
                        {isInvalid ? `Sisa: ${remaining.toFixed(0)}%` : 'Sudah Pas 100%'}
                      </span>
                      {isInvalid ? <AlertCircle size={14} className="text-orange-400" /> : <CheckCircle2 size={14} className="text-green-500" />}
                    </div>
                  </div>
                  
                  <div className="p-4 bg-white">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-slate-400 border-b border-gray-100">
                          <th className="text-left font-bold py-2 uppercase tracking-tighter">Target Spec</th>
                          <th className="text-right font-bold py-2 uppercase tracking-tighter w-16">%</th>
                          <th className="text-right font-bold py-2 uppercase tracking-tighter">Hasil Kg</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {SPECS.map(targetSpec => {
                          const pct = breakdowns[sourceSpec]?.[targetSpec] || 0;
                          const kg = weight * (pct / 100);
                          return (
                            <tr key={targetSpec} className={pct > 0 ? 'bg-slate-50/50' : ''}>
                              <td className="py-3 font-bold text-slate-600">{targetSpec}</td>
                              <td className="py-3 text-right">
                                <input
                                  type="number"
                                  value={pct || ''}
                                  onChange={(e) => updateBreakdownPercent(sourceSpec, targetSpec, e.target.value)}
                                  placeholder="0"
                                  className="w-12 text-right bg-transparent focus:outline-none font-bold text-slate-900"
                                />
                              </td>
                              <td className="py-3 text-right font-mono text-slate-400">
                                {kg > 0 ? kg.toFixed(2) : '-'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {/* Results Summary */}
        {results.totalQty > 0 && (
          <section className="animate-in fade-in duration-500">
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">5. Ringkasan Nota</h2>
            <div className="border border-slate-900 rounded-3xl overflow-hidden shadow-2xl shadow-slate-200">
              <div className="bg-slate-900 text-white p-6">
                <div className="flex items-center gap-2 mb-6 text-slate-400">
                  <Calculator size={16} />
                  <span className="text-[10px] font-black uppercase tracking-widest">Kalkulasi Akhir</span>
                </div>
                
                <div className="space-y-4">
                  <div className="flex justify-between items-end border-b border-slate-800 pb-2">
                    <span className="text-sm font-medium text-slate-400">Total Qty</span>
                    <span className="text-2xl font-black">{results.totalQty.toFixed(2)} <span className="text-xs">kg</span></span>
                  </div>
                  <div className="flex justify-between items-end border-b border-slate-800 pb-2">
                    <span className="text-sm font-medium text-slate-400">Total Fresh</span>
                    <span className="text-xl font-bold">Rp {formatCurrency(results.totalFresh)}</span>
                  </div>
                  {mode === 'rajungan' && (
                    <div className="flex justify-between items-end border-b border-slate-800 pb-2">
                      <span className="text-xs font-bold text-blue-400 italic">Subsidi PBB</span>
                      <span className="text-lg font-bold text-blue-400">Rp {formatCurrency(results.subsidi)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-end pt-2">
                    <span className="text-base font-black text-white">TOTAL NOTA</span>
                    <span className="text-3xl font-black text-white">Rp {formatCurrency(results.totalNota)}</span>
                  </div>
                </div>
              </div>

              <div className="p-6 bg-white space-y-6">
                <div className="flex justify-between items-center px-2 py-1 bg-slate-50 rounded-lg">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">TN / KG</span>
                  <span className="text-sm font-black text-slate-900">Rp {formatCurrency(results.tn)}</span>
                </div>

                <button
                  onClick={sendToWA}
                  className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black text-sm tracking-widest flex items-center justify-center gap-3 hover:bg-black transition-all active:scale-95 shadow-lg shadow-slate-200"
                >
                  <Send size={18} className="animate-bounce" />
                  KIRIM WHATSAPP
                </button>
              </div>
            </div>
          </section>
        )}

        <footer className="mt-16 text-center">
          <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.3em]">
            PBB internal app • build.2024.v2
          </p>
        </footer>
      </div>
    </div>
  );
}
