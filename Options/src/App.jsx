import React, { useState, useMemo } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, 
  ResponsiveContainer, ReferenceLine, ReferenceDot 
} from 'recharts';
import { 
  AlertTriangle, Info, TrendingUp, DollarSign, ShieldAlert, 
  ArrowRight, Percent, BookOpen, Flame, Star, Zap, BookOpenText
} from 'lucide-react';

// --- Pure Helper Functions ---
const cleanNum = (val) => Number(val) || 0;
const formatCurrency = (val) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);

export default function App() {
  // --- State Management ---
  const [costBasis, setCostBasis] = useState(1.61);
  const [strikePrice, setStrikePrice] = useState(2.00);
  const [premium, setPremium] = useState(0.12);
  const [daysToExpiry, setDaysToExpiry] = useState(30);
  
  // Story Tracking State
  const [activeScenario, setActiveScenario] = useState(null);

  // Platform & Account Toggles
  const [isTFSA, setIsTFSA] = useState(true);
  const [isUSStock, setIsUSStock] = useState(false); // Triggers WS FX fee logic

  // --- High Profit Scenarios with Stories ---
  const PROFIT_SCENARIOS = [
    { 
      id: 1, name: "The Meme Stock Surge", 
      cost: 20.00, strike: 35.00, prem: 4.50, days: 30, 
      icon: Flame, color: "text-orange-500", bg: "bg-orange-50", border: "border-orange-200",
      desc: "High volatility pays massive premiums. Profit $1,950 on a $2K investment.",
      storyTitle: "Riding the Volatility Wave",
      storyBody: "It's meme stock season, and a popular retail company is trending online. The implied volatility (IV) is so astronomically high that greedy option buyers are willing to pay ridiculous sums just for the chance the stock doubles. You buy 100 shares at $20. Instead of just hoping it goes up blindly, you sell the $35 strike call and immediately pocket $450 in cash. Why? Because you are selling 'hope' to speculators. If the stock hits $35, your shares are called away, but you've locked in $1,500 in capital gains plus the $450 premium. A massive 97.5% return in 30 days, fueled entirely by internet hype."
    },
    { 
      id: 2, name: "The Perfect Tech Run", 
      cost: 120.00, strike: 140.00, prem: 6.50, days: 45, 
      icon: Star, color: "text-amber-500", bg: "bg-amber-50", border: "border-amber-200",
      desc: "Solid capital gains + rich premium. Make $2,650 if assigned.",
      storyTitle: "The Earnings Run-Up",
      storyBody: "A major tech giant is about to announce its quarterly earnings. You got in at $120 a few months ago. The stock is hovering around $130 now, and option premiums are inflating because the market expects a big move after the announcement. You sell a 45-day call at $140 for a juicy $6.50 premium ($650 total). You are completely happy to sell at $140 if the stock pops on good news. If earnings disappoint and the stock drops, that $650 premium acts as a cushion to lower your breakeven. In the perfect scenario, it rallies, your shares are called away at $140, and you walk away with a massive $2,650 profit with zero stress about the post-earnings drop."
    },
    { 
      id: 3, name: "The Quick Income Flip", 
      cost: 10.00, strike: 12.00, prem: 1.20, days: 14, 
      icon: Zap, color: "text-yellow-500", bg: "bg-yellow-50", border: "border-yellow-200",
      desc: "Fast 2-week expiration. 32% return if the stock hits $12.",
      storyTitle: "The Catalyst Trade",
      storyBody: "You spot a smaller $10 stock with strong momentum and an upcoming product catalyst in two weeks. Options on low-priced stocks often have bloated premiums relative to the stock price. You sell a near-the-money $12 call expiring in just 14 days, collecting $1.20 per share ($120 total). That is an immediate 12% cash yield on your capital in just two weeks! If the catalyst pushes the stock over $12, you sell for a 20% capital gain plus keep the premium, netting $320 in days. If the stock trades flat, you keep the $120 and can sell another call next week."
    }
  ];

  const loadScenario = (scenario) => {
    setCostBasis(scenario.cost);
    setStrikePrice(scenario.strike);
    setPremium(scenario.prem);
    setDaysToExpiry(scenario.days);
    setActiveScenario(scenario);
  };

  const handleManualInput = (setter) => (e) => {
    setter(e.target.value);
    setActiveScenario(null); // Clear the story if the user alters the math manually
  };

  // --- Core Calculations (Wrapped in useMemo for performance) ---
  const metrics = useMemo(() => {
    const shares = 100;
    const totalCost = cleanNum(costBasis) * shares;
    const totalPremium = cleanNum(premium) * shares;
    
    // Standard Metrics
    const breakeven = cleanNum(costBasis) - cleanNum(premium);
    const standardMaxProfit = ((cleanNum(strikePrice) - cleanNum(costBasis)) * shares) + totalPremium;
    const maxLoss = totalCost - totalPremium; // If stock goes to $0

    // Brokerage Friction (Wealthsimple 1.5% FX Fee on Assignment of US Stocks)
    let assignmentFrictionFee = 0;
    if (isUSStock) {
      assignmentFrictionFee = (cleanNum(strikePrice) * shares) * 0.015;
    }

    const netMaxProfit = standardMaxProfit - assignmentFrictionFee;
    
    // Return Percentages
    const returnIfAssigned = (netMaxProfit / totalCost) * 100;
    const returnFromPremium = (totalPremium / totalCost) * 100;

    return {
      shares, totalCost, totalPremium, breakeven, netMaxProfit, maxLoss,
      assignmentFrictionFee, returnIfAssigned, returnFromPremium
    };
  }, [costBasis, strikePrice, premium, isUSStock]);

  // --- Chart Data Generation ---
  const chartData = useMemo(() => {
    const data = [];
    const basePrice = cleanNum(costBasis) || cleanNum(strikePrice) || 1;
    const minP = Math.max(0, basePrice * 0.4);
    const maxP = Math.max(cleanNum(strikePrice) * 1.5, basePrice * 1.5);
    const step = (maxP - minP) / 50;

    for (let p = minP; p <= maxP; p += step) {
      let profit;
      // If stock price is at or below strike, option expires worthless. You keep premium + unrealized P&L on shares.
      if (p <= cleanNum(strikePrice)) {
        profit = ((p - cleanNum(costBasis)) * 100) + metrics.totalPremium;
      } else {
        // If stock price is above strike, you are assigned. Profit is capped.
        profit = metrics.netMaxProfit;
      }
      
      data.push({
        stockPrice: Number(p.toFixed(2)),
        profit: Number(profit.toFixed(2)),
      });
    }
    return data;
  }, [strikePrice, costBasis, metrics]);

  // --- Dynamic Gradient Offset Calculation ---
  const gradientOffset = useMemo(() => {
    if (!chartData || chartData.length === 0) return 0;
    
    const dataMax = Math.max(...chartData.map((i) => i.profit));
    const dataMin = Math.min(...chartData.map((i) => i.profit));

    if (dataMax <= 0) return 0; // All negative (all red)
    if (dataMin >= 0) return 1; // All positive (all green)

    return dataMax / (dataMax - dataMin);
  }, [chartData]);

  // --- Custom Tooltip for Chart ---
  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const { stockPrice, profit } = payload[0].payload;
      const isAssigned = stockPrice >= cleanNum(strikePrice);
      
      return (
        <div className="bg-white p-4 border border-slate-200 shadow-xl rounded-lg">
          <p className="font-bold text-slate-800 mb-2">At Expiry: {formatCurrency(stockPrice)}</p>
          <p className={`font-semibold ${profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            Total P&L: {formatCurrency(profit)}
          </p>
          <div className="mt-2 text-xs text-slate-500 space-y-1">
            <p>Outcome: {isAssigned ? 'Shares Called Away' : 'Keep Shares + Premium'}</p>
            {isAssigned && isUSStock && (
              <p className="text-amber-600">Includes {formatCurrency(metrics.assignmentFrictionFee)} FX Fee</p>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans p-4 md:p-8">
      {/* Header */}
      <header className="mb-8">
        <h1 className="text-3xl font-extrabold text-slate-800 flex items-center gap-3">
          <BookOpenText className="text-blue-600" size={32} />
          Covered Call Canvas
        </h1>
        <p className="text-slate-500 mt-2 max-w-3xl">
          Evaluate the risk/reward of selling a single call option against 100 shares you already own. 
          Click a scenario to see how options traders maximize their profits.
        </p>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        
        {/* LEFT COLUMN: Inputs & Controls (4 columns) */}
        <div className="xl:col-span-4 space-y-6">
          
          {/* High Profit Scenarios Card */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h2 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-3 mb-4 flex items-center gap-2">
              <TrendingUp size={18} className="text-emerald-500"/> High Profit Scenarios
            </h2>
            <p className="text-xs text-slate-500 mb-4">Click a scenario to load the math and read the story behind the trade.</p>
            
            <div className="space-y-3">
              {PROFIT_SCENARIOS.map(scenario => {
                const Icon = scenario.icon;
                const isActive = activeScenario?.id === scenario.id;
                return (
                  <button 
                    key={scenario.id}
                    onClick={() => loadScenario(scenario)}
                    className={`w-full text-left p-3 rounded-lg border transition-all group ${
                      isActive 
                      ? `${scenario.bg} ${scenario.border} shadow-md ring-2 ring-blue-400 ring-offset-1` 
                      : `bg-white border-slate-200 hover:${scenario.bg} hover:border-slate-300`
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Icon size={16} className={isActive ? scenario.color : "text-slate-400 group-hover:" + scenario.color} />
                      <p className={`font-bold text-sm transition-colors ${isActive ? "text-blue-900" : "text-slate-700 group-hover:text-blue-700"}`}>
                        {scenario.name}
                      </p>
                    </div>
                    <p className="text-xs text-slate-500 leading-tight">{scenario.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Input Card */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h2 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-3 mb-5 flex items-center gap-2">
              <BookOpen size={18} className="text-blue-500"/> Trade Parameters
            </h2>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Cost Basis</label>
                  <div className="relative">
                    <DollarSign size={14} className="absolute left-3 top-3 text-slate-400" />
                    <input 
                      type="number" step="0.01" 
                      value={costBasis} onChange={handleManualInput(setCostBasis)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div className="bg-blue-50/50 p-3 rounded-lg border border-blue-100 -mt-3">
                  <label className="block text-xs font-semibold text-blue-800 uppercase tracking-wider mb-1">Strike Price</label>
                  <div className="relative">
                    <DollarSign size={14} className="absolute left-3 top-3 text-blue-500" />
                    <input 
                      type="number" step="0.01"
                      value={strikePrice} onChange={handleManualInput(setStrikePrice)}
                      className="w-full bg-white border border-blue-200 rounded-lg pl-8 pr-3 py-2 text-blue-900 font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-emerald-50/50 p-3 rounded-lg border border-emerald-100">
                  <label className="block text-xs font-semibold text-emerald-800 uppercase tracking-wider mb-1">Premium Received</label>
                  <div className="relative">
                    <DollarSign size={14} className="absolute left-3 top-3 text-emerald-500" />
                    <input 
                      type="number" step="0.01"
                      value={premium} onChange={handleManualInput(setPremium)}
                      className="w-full bg-white border border-emerald-200 rounded-lg pl-8 pr-3 py-2 text-emerald-900 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
                <div className="pt-3">
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Days to Expiration</label>
                  <input 
                    type="number" 
                    value={daysToExpiry} onChange={handleManualInput(setDaysToExpiry)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Environmental Toggles */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h2 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-3 mb-5 flex items-center gap-2">
              <ShieldAlert size={18} className="text-slate-500"/> Account Environment
            </h2>
            <div className="space-y-4">
              <label className="flex items-start gap-3 cursor-pointer group">
                <div className="pt-1">
                  <input type="checkbox" checked={isTFSA} onChange={() => setIsTFSA(!isTFSA)} className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 border-gray-300" />
                </div>
                <div>
                  <p className="font-semibold text-slate-800 group-hover:text-blue-600 transition-colors">Trading in a TFSA</p>
                  <p className="text-xs text-slate-500 leading-tight">Monitors for CRA "Carrying on a Business" frequency risks.</p>
                </div>
              </label>

              <label className="flex items-start gap-3 cursor-pointer group">
                <div className="pt-1">
                  <input type="checkbox" checked={isUSStock} onChange={() => setIsUSStock(!isUSStock)} className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 border-gray-300" />
                </div>
                <div>
                  <p className="font-semibold text-slate-800 group-hover:text-blue-600 transition-colors">US Stock in CAD Account</p>
                  <p className="text-xs text-slate-500 leading-tight">Simulates Wealthsimple's 1.5% FX Fee upon assignment execution.</p>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Dashboard & Visualization (8 columns) */}
        <div className="xl:col-span-8 space-y-6">
          
          {/* KPI Banner */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 border-l-4 border-l-emerald-500">
              <p className="text-xs font-semibold text-slate-500 uppercase">Premium Collected</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{formatCurrency(metrics.totalPremium)}</p>
              <p className="text-xs text-slate-400 mt-1">Cash deposited immediately</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 border-l-4 border-l-blue-500">
              <p className="text-xs font-semibold text-slate-500 uppercase">Max Profit (Capped)</p>
              <p className="text-2xl font-bold text-blue-600 mt-1">{formatCurrency(metrics.netMaxProfit)}</p>
              <p className="text-xs text-slate-400 mt-1">If stock ≥ {formatCurrency(strikePrice)} at Expiry</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 border-l-4 border-l-purple-500">
              <p className="text-xs font-semibold text-slate-500 uppercase">New Breakeven</p>
              <p className="text-2xl font-bold text-purple-600 mt-1">{formatCurrency(metrics.breakeven)}</p>
              <p className="text-xs text-slate-400 mt-1">Cost reduced by premium</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 border-l-4 border-l-rose-500">
              <p className="text-xs font-semibold text-slate-500 uppercase">Max Loss (At Risk)</p>
              <p className="text-2xl font-bold text-rose-600 mt-1">{formatCurrency(metrics.maxLoss)}</p>
              <p className="text-xs text-slate-400 mt-1">If stock goes to $0.00</p>
            </div>
          </div>

          {/* Chart Section */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h2 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
              <TrendingUp size={18} className="text-indigo-500"/> Profit & Loss Payoff Diagram
            </h2>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="splitFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.4}/>
                      <stop offset={gradientOffset} stopColor="#10b981" stopOpacity={0.05}/>
                      <stop offset={gradientOffset} stopColor="#f43f5e" stopOpacity={0.05}/>
                      <stop offset="100%" stopColor="#f43f5e" stopOpacity={0.4}/>
                    </linearGradient>
                    <linearGradient id="splitStroke" x1="0" y1="0" x2="0" y2="1">
                      <stop offset={gradientOffset} stopColor="#10b981" stopOpacity={1}/>
                      <stop offset={gradientOffset} stopColor="#f43f5e" stopOpacity={1}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis 
                    dataKey="stockPrice" 
                    tickFormatter={(val) => `$${val}`}
                    tick={{fill: '#64748b', fontSize: 12}}
                    axisLine={{stroke: '#cbd5e1'}}
                  />
                  <YAxis 
                    tickFormatter={(val) => `$${val}`}
                    tick={{fill: '#64748b', fontSize: 12}}
                    axisLine={{stroke: '#cbd5e1'}}
                  />
                  <RechartsTooltip content={<CustomTooltip />} />
                  <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="3 3" />
                  <ReferenceLine x={cleanNum(costBasis)} stroke="#64748b" strokeDasharray="3 3" label={{ position: 'top', value: 'Cost Basis', fill: '#64748b', fontSize: 12 }} />
                  <ReferenceLine x={cleanNum(strikePrice)} stroke="#3b82f6" strokeDasharray="3 3" label={{ position: 'top', value: 'Strike Price', fill: '#3b82f6', fontSize: 12, fontWeight: 'bold' }} />
                  <ReferenceLine x={metrics.breakeven} stroke="#8b5cf6" strokeDasharray="3 3" label={{ position: 'bottom', value: 'Breakeven', fill: '#8b5cf6', fontSize: 12 }} />

                  <Area 
                    type="monotone" 
                    dataKey="profit" 
                    stroke="url(#splitStroke)" 
                    fill="url(#splitFill)" 
                    strokeWidth={2}
                    activeDot={{ r: 6, fill: '#475569', stroke: '#fff', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ACTIVE SCENARIO STORY MODULE */}
          {activeScenario && (
            <div className="bg-slate-800 rounded-xl shadow-lg border border-slate-700 p-6 text-white transform transition-all duration-500 ease-in-out">
              <div className="flex items-center gap-3 mb-4 border-b border-slate-600 pb-4">
                <div className={`p-2 rounded-lg ${activeScenario.bg} ${activeScenario.border}`}>
                  <activeScenario.icon className={activeScenario.color} size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-100">Case Study: {activeScenario.storyTitle}</h3>
                  <p className="text-sm text-slate-400">Read the mechanics of this trade to understand the profit chart above.</p>
                </div>
              </div>
              <p className="text-slate-300 leading-relaxed text-sm md:text-base">
                {activeScenario.storyBody}
              </p>
            </div>
          )}

          {/* Scenarios & Warnings Module */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* The Mechanics Summary */}
            <div className="bg-slate-50 rounded-xl border border-slate-200 p-6">
              <h3 className="font-bold text-slate-800 mb-4 border-b border-slate-200 pb-2">The Trade-Off Mechanics</h3>
              <ul className="space-y-4">
                <li className="flex gap-3">
                  <div className="mt-0.5"><div className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center"><Percent size={12} className="text-emerald-700"/></div></div>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Immediate Yield</p>
                    <p className="text-xs text-slate-600">You generate an immediate <strong>{metrics.returnFromPremium.toFixed(2)}%</strong> return on your capital just from collecting the premium.</p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <div className="mt-0.5"><div className="w-5 h-5 rounded-full bg-blue-100 flex items-center justify-center"><ArrowRight size={12} className="text-blue-700"/></div></div>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Capped Upside Limit</p>
                    <p className="text-xs text-slate-600">If the stock jumps significantly, your profit remains capped at <strong>{formatCurrency(metrics.netMaxProfit)}</strong>. You must be willing to part with your shares at {formatCurrency(strikePrice)}.</p>
                  </div>
                </li>
              </ul>
            </div>

            {/* Regulatory & Friction Engine */}
            <div className="space-y-4">
              
              {/* WS FX Friction Warning */}
              {isUSStock && (
                <div className="bg-amber-50 rounded-xl border border-amber-200 p-5 flex gap-3 shadow-sm">
                  <AlertTriangle className="text-amber-500 shrink-0" size={20} />
                  <div>
                    <h4 className="text-sm font-bold text-amber-900">Currency Friction Trap Detected</h4>
                    <p className="text-xs text-amber-800 mt-1">
                      If assigned, Wealthsimple charges a 1.5% FX fee on the <em>total notional value</em> of the shares sold. This will cost you <strong>{formatCurrency(metrics.assignmentFrictionFee)}</strong> automatically, reducing your expected Max Profit.
                    </p>
                  </div>
                </div>
              )}

              {/* TFSA Compliance Warning */}
              {isTFSA && (
                <div className="bg-indigo-50 rounded-xl border border-indigo-200 p-5 flex gap-3 shadow-sm">
                  <Info className="text-indigo-500 shrink-0" size={20} />
                  <div>
                    <h4 className="text-sm font-bold text-indigo-900">CRA TFSA Compliance Note</h4>
                    <p className="text-xs text-indigo-800 mt-1">
                      Selling covered calls is legal in a TFSA. However, <em>rolling</em> them frequently or executing short-term (weekly) trades can trigger an audit under the "Carrying on a Business" doctrine. Ensure this is a long-term yield strategy.
                    </p>
                  </div>
                </div>
              )}

              {!isTFSA && !isUSStock && (
                <div className="bg-green-50 rounded-xl border border-green-200 p-5 flex gap-3 shadow-sm h-full items-center">
                  <ShieldAlert className="text-green-500 shrink-0" size={20} />
                  <div>
                    <h4 className="text-sm font-bold text-green-900">Clear Operating Environment</h4>
                    <p className="text-xs text-green-800 mt-1">
                      Standard account execution parameters apply. No structural FX friction or registered account limitations detected.
                    </p>
                  </div>
                </div>
              )}

            </div>
          </div>

        </div>
      </div>

      {/* Footer Credits */}
      <footer className="mt-12 border-t border-slate-200 pt-8 pb-4 flex flex-col items-center justify-center space-y-2 text-sm text-slate-500">
        <p>
          Made by{' '}
          <a 
            href="https://github.com/AaftabKhanna7" 
            target="_blank" 
            rel="noopener noreferrer"
            className="font-bold text-blue-600 hover:text-blue-800 hover:underline transition-colors"
          >
            Aaftab Khanna
          </a>
        </p>
        <p>
          Github :{' '}
          <a 
            href="https://github.com/AaftabKhanna7" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-800 hover:underline transition-colors"
          >
            https://github.com/AaftabKhanna7
          </a>
        </p>
      </footer>
    </div>
  );
}