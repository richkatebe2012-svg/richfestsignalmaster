import React, { useState } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import { PAYMENT_METHODS, SUBSCRIPTION_PLANS, COPYRIGHT_TEXT, PLAN_TOOLTIPS } from '@/data/constants';
import { Phone, Globe, Copy, Check, Send, Loader2, CreditCard, AlertCircle, Building2, Landmark, ArrowLeft, Info, AlertTriangle, Camera, Zap, X } from 'lucide-react';

const PaymentScreen: React.FC = () => {
  const { user, setScreen } = useAppContext();
  const [selectedPlan, setSelectedPlan] = useState('plan_a');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [transRef, setTransRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState('');
  const [showTooltip, setShowTooltip] = useState('');

  // Filter out free trial from payment plans
  const payablePlans = SUBSCRIPTION_PLANS.filter(p => p.price > 0);
  const plan = payablePlans.find(p => p.id === selectedPlan) || payablePlans[0];

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(''), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transRef || !paymentMethod || !user) return;
    setSubmitting(true);
    try {
      await supabase.from('payments').insert({
        user_id: user.id,
        plan: selectedPlan,
        amount: plan?.price || 0,
        payment_method: paymentMethod,
        transaction_reference: transRef,
        status: 'pending',
      });
      setSubmitted(true);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-lg mx-auto">
        <div className="bg-[#111827] border border-emerald-500/20 rounded-2xl p-8 text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto mb-4">
            <Check className="w-8 h-8 text-emerald-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Payment Submitted</h2>
          <p className="text-sm text-gray-400 mb-6">Your payment is being verified by our admin team. Your subscription will be activated within 24 hours.</p>
          <div className="bg-white/5 rounded-xl p-4 mb-6 text-left space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Plan</span>
              <span className="text-white font-medium">{plan?.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Amount</span>
              <span className="text-white font-medium">${plan?.price}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Method</span>
              <span className="text-white font-medium">{paymentMethod}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Reference</span>
              <span className="text-white font-mono text-xs">{transRef}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Per Platform/Day</span>
              <span className="text-amber-400 font-medium">{plan?.screenshotsPerDay} screenshots + {plan?.signalsPerDay} auto signals</span>
            </div>
          </div>
          <button onClick={() => setScreen('dashboard')} className="px-6 py-3 bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-bold rounded-xl hover:shadow-lg transition-all">
            Back to Dashboard
          </button>
        </div>
        <div className="text-center py-4 mt-4">
          <p className="text-[11px] text-gray-600">{COPYRIGHT_TEXT}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => setScreen('subscription')} className="p-2 bg-white/5 rounded-lg hover:bg-white/10 transition-colors">
          <ArrowLeft className="w-4 h-4 text-gray-400" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-white">Make Payment</h1>
          <p className="text-xs text-gray-500 mt-0.5">Choose your plan and submit payment details</p>
        </div>
      </div>

      {/* Plan Selection — Plan A/B/C/D */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Select Plan</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {payablePlans.map(p => {
            const tooltip = PLAN_TOOLTIPS[p.id];
            return (
              <button
                key={p.id}
                onClick={() => setSelectedPlan(p.id)}
                className={`p-4 rounded-xl border text-left transition-all relative ${
                  selectedPlan === p.id
                    ? 'bg-amber-500/10 border-amber-500/30 ring-1 ring-amber-500/20'
                    : 'bg-[#111827] border-white/5 hover:border-white/10'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="text-sm font-semibold text-white">{p.name}</div>
                  {tooltip && (
                    <div className="relative">
                      <button
                        onClick={(e) => { e.stopPropagation(); setShowTooltip(showTooltip === p.id ? '' : p.id); }}
                        className="p-1 rounded hover:bg-white/10 text-gray-500 hover:text-amber-400 transition-colors"
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                      {showTooltip === p.id && (
                        <div className="absolute right-0 bottom-full mb-2 w-60 p-3 bg-[#1a1f2e] border border-amber-500/20 rounded-xl shadow-2xl z-50">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
                            <p className="text-[10px] text-gray-300 leading-relaxed">{tooltip.text}</p>
                          </div>
                          <button onClick={(e) => { e.stopPropagation(); setShowTooltip(''); }} className="absolute top-1.5 right-1.5 text-gray-500 hover:text-white">
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="text-2xl font-bold text-amber-400 font-mono mt-1">${p.price}</div>
                <div className="text-xs text-gray-500 mt-1">{p.duration}</div>
                {/* Per-platform allocation */}
                <div className="mt-2 p-2 bg-white/[0.03] rounded-lg border border-white/5">
                  <div className="text-[8px] text-gray-500 uppercase tracking-wider mb-1 font-bold">Per Platform / Day</div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      <Camera className="w-2.5 h-2.5 text-violet-400" />
                      <span className="text-[9px] text-violet-400 font-bold">{p.screenshotsPerDay} screenshots</span>
                    </div>
                    <span className="text-[9px] text-gray-600">+</span>
                    <div className="flex items-center gap-1">
                      <Zap className="w-2.5 h-2.5 text-amber-400" />
                      <span className="text-[9px] text-amber-400 font-bold">{p.signalsPerDay} auto signals</span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ═══ MOBILE MONEY ═══ */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-2">
          <Phone className="w-4 h-4 text-blue-400" />
          Mobile Money (Zambia)
        </h3>
        {PAYMENT_METHODS.mobileMoney.map((method, i) => (
          <div key={i} className={`p-4 rounded-xl border transition-all cursor-pointer ${
            paymentMethod === method.name ? 'bg-amber-500/10 border-amber-500/30' : 'bg-[#111827] border-white/5 hover:border-white/10'
          }`} onClick={() => setPaymentMethod(method.name)}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
                  <Phone className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">{method.name}</div>
                  <div className="text-sm text-gray-400 font-mono">{method.number}</div>
                  <div className="text-[10px] text-gray-500">Account: {method.holder}</div>
                </div>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); copyToClipboard(method.number, method.name); }}
                className="p-2 hover:bg-white/5 rounded-lg transition-colors"
              >
                {copied === method.name ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-gray-500" />}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* ═══ ONLINE PAYMENTS ═══ */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-2">
          <Globe className="w-4 h-4 text-amber-400" />
          Online Payments
        </h3>
        {PAYMENT_METHODS.online.map((method, i) => (
          <div key={i} className={`p-4 rounded-xl border transition-all cursor-pointer ${
            paymentMethod === method.name ? 'bg-amber-500/10 border-amber-500/30' : 'bg-[#111827] border-white/5 hover:border-white/10'
          }`} onClick={() => setPaymentMethod(method.name)}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center">
                  <Globe className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">{method.name}</div>
                  <div className="text-sm text-gray-400 font-mono">{method.address}</div>
                </div>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); copyToClipboard(method.address, method.name); }}
                className="p-2 hover:bg-white/5 rounded-lg transition-colors"
              >
                {copied === method.name ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-gray-500" />}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* ═══ BANK TRANSFER ═══ */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-2">
          <Landmark className="w-4 h-4 text-emerald-400" />
          Bank Transfer
        </h3>
        {PAYMENT_METHODS.bank.map((bank, i) => (
          <div key={i} className={`p-5 rounded-xl border transition-all cursor-pointer ${
            paymentMethod === bank.name ? 'bg-amber-500/10 border-amber-500/30' : 'bg-[#111827] border-white/5 hover:border-white/10'
          }`} onClick={() => setPaymentMethod(bank.name)}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                <Building2 className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">{bank.name}</div>
                <div className="text-[10px] text-gray-500">{bank.branch}</div>
              </div>
            </div>
            <div className="space-y-2.5 bg-white/[0.02] rounded-xl p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">Account Name</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-white font-medium">{bank.accountName}</span>
                  <button onClick={(e) => { e.stopPropagation(); copyToClipboard(bank.accountName, 'accountName'); }} className="p-1 hover:bg-white/5 rounded transition-colors">
                    {copied === 'accountName' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-gray-500" />}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">Account Number</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-white font-mono font-bold">{bank.accountNumber}</span>
                  <button onClick={(e) => { e.stopPropagation(); copyToClipboard(bank.accountNumber, 'accountNumber'); }} className="p-1 hover:bg-white/5 rounded transition-colors">
                    {copied === 'accountNumber' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-gray-500" />}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">SWIFT Code</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-white font-mono">{bank.swiftCode}</span>
                  <button onClick={(e) => { e.stopPropagation(); copyToClipboard(bank.swiftCode, 'swiftCode'); }} className="p-1 hover:bg-white/5 rounded transition-colors">
                    {copied === 'swiftCode' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-gray-500" />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Transaction Reference */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="text-sm font-semibold text-gray-400 mb-2 block">Transaction Reference</label>
          <input
            type="text"
            value={transRef}
            onChange={e => setTransRef(e.target.value)}
            placeholder="Enter your transaction reference or ID"
            className="w-full px-4 py-3 bg-[#111827] border border-white/10 rounded-xl text-white text-sm placeholder:text-gray-600 focus:outline-none focus:border-amber-500/50"
            required
          />
        </div>

        {!paymentMethod && (
          <div className="flex items-center gap-2 text-xs text-amber-400">
            <AlertCircle className="w-3.5 h-3.5" />
            Please select a payment method above
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !paymentMethod || !transRef}
          className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-bold rounded-xl hover:shadow-lg hover:shadow-amber-500/25 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          {submitting ? 'Submitting...' : `Submit Payment - $${plan?.price}`}
        </button>
      </form>

      {/* Copyright */}
      <div className="text-center py-4 border-t border-white/5">
        <p className="text-[11px] text-gray-600">{COPYRIGHT_TEXT}</p>
      </div>
    </div>
  );
};

export default PaymentScreen;
